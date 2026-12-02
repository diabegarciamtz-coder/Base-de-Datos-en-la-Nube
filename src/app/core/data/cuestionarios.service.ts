import { inject, Injectable } from '@angular/core';
import {
  Cuestionario,
  CuestionarioEstado,
  Pregunta,
  PreguntaInput,
} from '../models/domain.models';
import { mensajeError, SupabaseService } from '../services/supabase.service';

interface CuestionarioCrudo extends Omit<Cuestionario, 'preguntas'> {
  preguntas: Pregunta[] | null;
}

const SELECCION = '*, preguntas:pregunta(id_pregunta, id_cuestionario, numero, texto)';

@Injectable({ providedIn: 'root' })
export class CuestionariosService {
  private readonly supabase = inject(SupabaseService);
  private readonly cliente = this.supabase.client;

  async listar(estado?: CuestionarioEstado): Promise<Cuestionario[]> {
    let consulta = this.cliente
      .from('cuestionario')
      .select(SELECCION)
      .order('nombre')
      .order('version', { ascending: false });
    if (estado) {
      consulta = consulta.eq('estado', estado);
    }
    const { data, error } = await consulta;
    if (error) {
      throw new Error(mensajeError(error));
    }
    return ((data ?? []) as unknown as CuestionarioCrudo[]).map((fila) => ({
      ...fila,
      preguntas: [...(fila.preguntas ?? [])].sort((a, b) => a.numero - b.numero),
    }));
  }

  async obtener(id: number): Promise<Cuestionario> {
    const { data, error } = await this.cliente
      .from('cuestionario')
      .select(SELECCION)
      .eq('id_cuestionario', id)
      .single<CuestionarioCrudo>();
    if (error) {
      throw new Error(mensajeError(error));
    }
    return {
      ...data,
      preguntas: [...(data.preguntas ?? [])].sort((a, b) => a.numero - b.numero),
    };
  }

  async crear(input: {
    nombre: string;
    version: number;
    estado: CuestionarioEstado;
    preguntas: PreguntaInput[];
  }): Promise<Cuestionario> {
    const { data, error } = await this.cliente
      .from('cuestionario')
      .insert({
        nombre: input.nombre.trim(),
        version: input.version,
        estado: input.estado,
      })
      .select('id_cuestionario')
      .single<{ id_cuestionario: number }>();

    if (error) {
      throw new Error(mensajeError(error));
    }

    const { error: errorPreguntas } = await this.cliente.from('pregunta').insert(
      input.preguntas.map((pregunta, indice) => ({
        id_cuestionario: data.id_cuestionario,
        numero: indice + 1,
        texto: pregunta.texto.trim(),
      })),
    );

    if (errorPreguntas) {
      // No se permite dejar un cuestionario sin preguntas: se revierte la cabecera.
      await this.cliente.from('cuestionario').delete().eq('id_cuestionario', data.id_cuestionario);
      throw new Error(mensajeError(errorPreguntas));
    }

    return this.obtener(data.id_cuestionario);
  }

  async actualizar(
    id: number,
    input: {
      nombre: string;
      version: number;
      estado: CuestionarioEstado;
      preguntas: PreguntaInput[];
    },
  ): Promise<Cuestionario> {
    const { error: errorCabecera } = await this.cliente
      .from('cuestionario')
      .update({
        nombre: input.nombre.trim(),
        version: input.version,
        estado: input.estado,
      })
      .eq('id_cuestionario', id);

    if (errorCabecera) {
      throw new Error(mensajeError(errorCabecera));
    }

    const { error: errorBorrado } = await this.cliente
      .from('pregunta')
      .delete()
      .eq('id_cuestionario', id);

    if (errorBorrado) {
      throw new Error(
        'No se pueden modificar las preguntas: el cuestionario ya tiene respuestas registradas. ' +
          'Duplica el cuestionario para crear una nueva versión.',
      );
    }

    const { error: errorPreguntas } = await this.cliente.from('pregunta').insert(
      input.preguntas.map((pregunta, indice) => ({
        id_cuestionario: id,
        numero: indice + 1,
        texto: pregunta.texto.trim(),
      })),
    );

    if (errorPreguntas) {
      throw new Error(mensajeError(errorPreguntas));
    }

    return this.obtener(id);
  }

  async cambiarEstado(id: number, estado: CuestionarioEstado): Promise<void> {
    const { error } = await this.cliente
      .from('cuestionario')
      .update({ estado })
      .eq('id_cuestionario', id);
    if (error) {
      throw new Error(mensajeError(error));
    }
  }

  async activo(): Promise<Cuestionario | null> {
    const { data, error } = await this.cliente
      .from('cuestionario')
      .select(SELECCION)
      .eq('estado', 'activo')
      .order('version', { ascending: false })
      .limit(1)
      .maybeSingle<CuestionarioCrudo>();

    if (error) {
      throw new Error(mensajeError(error));
    }
    if (!data) {
      return null;
    }
    return {
      ...data,
      preguntas: [...(data.preguntas ?? [])].sort((a, b) => a.numero - b.numero),
    };
  }
}
