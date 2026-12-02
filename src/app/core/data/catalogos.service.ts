import { inject, Injectable } from '@angular/core';
import {
  Grupo,
  Imparticion,
  ImparticionDetalle,
  Materia,
  Profesor,
} from '../models/domain.models';
import { mensajeError, SupabaseService } from '../services/supabase.service';

interface GrupoAnidado {
  clave: string;
}

interface ProfesorAnidado {
  nombre: string;
  apellidos: string;
}

interface MateriaAnidada {
  nombre: string;
}

interface ImparticionCruda {
  id_imparticion: number;
  id_grupo: number;
  id_profesor: number;
  id_materia: number;
  activo: boolean;
  grupo: GrupoAnidado | GrupoAnidado[] | null;
  profesor: ProfesorAnidado | ProfesorAnidado[] | null;
  materia: MateriaAnidada | MateriaAnidada[] | null;
}

function primero<T>(valor: T | T[] | null): T | null {
  return Array.isArray(valor) ? (valor[0] ?? null) : valor;
}

@Injectable({ providedIn: 'root' })
export class CatalogosService {
  private readonly supabase = inject(SupabaseService);
  private readonly cliente = this.supabase.client;

  async materias(incluirInactivas = true): Promise<Materia[]> {
    let consulta = this.cliente.from('materia').select('*').order('nombre');
    if (!incluirInactivas) {
      consulta = consulta.eq('activo', true);
    }
    const { data, error } = await consulta;
    if (error) {
      throw new Error(mensajeError(error));
    }
    return (data ?? []) as Materia[];
  }

  async guardarMateria(input: { id_materia?: number; nombre: string; activo?: boolean }): Promise<Materia> {
    const registro = {
      nombre: input.nombre.trim(),
      activo: input.activo ?? true,
    };
    const consulta = input.id_materia
      ? this.cliente.from('materia').update(registro).eq('id_materia', input.id_materia)
      : this.cliente.from('materia').insert(registro);
    const { data, error } = await consulta.select().single<Materia>();
    if (error) {
      throw new Error(mensajeError(error));
    }
    return data;
  }

  async cambiarActivoMateria(id: number, activo: boolean): Promise<void> {
    const { error } = await this.cliente.from('materia').update({ activo }).eq('id_materia', id);
    if (error) {
      throw new Error(mensajeError(error));
    }
  }

  async profesores(incluirInactivos = true): Promise<Profesor[]> {
    let consulta = this.cliente.from('profesor').select('*').order('apellidos').order('nombre');
    if (!incluirInactivos) {
      consulta = consulta.eq('activo', true);
    }
    const { data, error } = await consulta;
    if (error) {
      throw new Error(mensajeError(error));
    }
    return (data ?? []) as Profesor[];
  }

  async guardarProfesor(input: {
    id_profesor?: number;
    nombre: string;
    apellidos: string;
    activo?: boolean;
  }): Promise<Profesor> {
    const registro = {
      nombre: input.nombre.trim(),
      apellidos: input.apellidos.trim(),
      activo: input.activo ?? true,
    };
    const consulta = input.id_profesor
      ? this.cliente.from('profesor').update(registro).eq('id_profesor', input.id_profesor)
      : this.cliente.from('profesor').insert(registro);
    const { data, error } = await consulta.select().single<Profesor>();
    if (error) {
      throw new Error(mensajeError(error));
    }
    return data;
  }

  async cambiarActivoProfesor(id: number, activo: boolean): Promise<void> {
    const { error } = await this.cliente.from('profesor').update({ activo }).eq('id_profesor', id);
    if (error) {
      throw new Error(mensajeError(error));
    }
  }

  async grupos(incluirInactivos = true): Promise<Grupo[]> {
    let consulta = this.cliente.from('grupo').select('*').order('clave');
    if (!incluirInactivos) {
      consulta = consulta.eq('activo', true);
    }
    const { data, error } = await consulta;
    if (error) {
      throw new Error(mensajeError(error));
    }
    return (data ?? []) as Grupo[];
  }

  async guardarGrupo(input: {
    id_grupo?: number;
    clave: string;
    num_alumnos: number;
    activo?: boolean;
  }): Promise<Grupo> {
    const registro = {
      clave: input.clave.trim().toUpperCase(),
      num_alumnos: input.num_alumnos,
      activo: input.activo ?? true,
    };
    const consulta = input.id_grupo
      ? this.cliente.from('grupo').update(registro).eq('id_grupo', input.id_grupo)
      : this.cliente.from('grupo').insert(registro);
    const { data, error } = await consulta.select().single<Grupo>();
    if (error) {
      throw new Error(mensajeError(error));
    }
    return data;
  }

  async cambiarActivoGrupo(id: number, activo: boolean): Promise<void> {
    const { error } = await this.cliente.from('grupo').update({ activo }).eq('id_grupo', id);
    if (error) {
      throw new Error(mensajeError(error));
    }
  }

  async imparticiones(): Promise<ImparticionDetalle[]> {
    const { data, error } = await this.cliente
      .from('imparticion')
      .select(
        'id_imparticion, id_grupo, id_profesor, id_materia, activo, ' +
          'grupo:grupo!inner(clave), ' +
          'profesor:profesor!inner(nombre, apellidos), ' +
          'materia:materia!inner(nombre)',
      )
      .order('id_imparticion');

    if (error) {
      throw new Error(mensajeError(error));
    }

    return ((data ?? []) as unknown as ImparticionCruda[]).map((fila) => {
      const grupo = primero(fila.grupo);
      const profesor = primero(fila.profesor);
      const materia = primero(fila.materia);
      return {
        id_imparticion: fila.id_imparticion,
        id_grupo: fila.id_grupo,
        id_profesor: fila.id_profesor,
        id_materia: fila.id_materia,
        activo: fila.activo,
        grupo: grupo?.clave ?? '—',
        profesor: profesor ? `${profesor.nombre} ${profesor.apellidos}` : '—',
        materia: materia?.nombre ?? '—',
      };
    });
  }

  async crearImparticion(input: Omit<Imparticion, 'id_imparticion' | 'activo'>): Promise<Imparticion> {
    const { data, error } = await this.cliente
      .from('imparticion')
      .insert({
        id_grupo: input.id_grupo,
        id_profesor: input.id_profesor,
        id_materia: input.id_materia,
        activo: true,
      })
      .select()
      .single<Imparticion>();
    if (error) {
      throw new Error(mensajeError(error));
    }
    return data;
  }

  async cambiarActivoImparticion(id: number, activo: boolean): Promise<void> {
    const { error } = await this.cliente
      .from('imparticion')
      .update({ activo })
      .eq('id_imparticion', id);
    if (error) {
      throw new Error(mensajeError(error));
    }
  }

  async eliminarImparticion(id: number): Promise<void> {
    const { error } = await this.cliente.from('imparticion').delete().eq('id_imparticion', id);
    if (error) {
      throw new Error(mensajeError(error));
    }
  }

  async reasignarImparticion(
    id: number,
    input: { id_grupo: number; id_profesor: number; id_materia: number },
  ): Promise<Imparticion> {
    const { data, error } = await this.cliente
      .from('imparticion')
      .update({
        id_grupo: input.id_grupo,
        id_profesor: input.id_profesor,
        id_materia: input.id_materia,
        activo: true,
      })
      .eq('id_imparticion', id)
      .select()
      .single<Imparticion>();
    if (error) {
      throw new Error(mensajeError(error));
    }
    return data;
  }

  async asignacionExiste(id_grupo: number, id_profesor: number, id_materia: number): Promise<boolean> {
    const { data, error } = await this.cliente
      .from('imparticion')
      .select('id_imparticion')
      .eq('id_grupo', id_grupo)
      .eq('id_profesor', id_profesor)
      .eq('id_materia', id_materia)
      .limit(1);
    if (error) {
      throw new Error(mensajeError(error));
    }
    return (data?.length ?? 0) > 0;
  }

  async tieneRespuestas(id_imparticion: number): Promise<boolean> {
    const { data, error } = await this.cliente
      .from('respuesta')
      .select('id_participacion')
      .eq('id_imparticion', id_imparticion)
      .limit(1);
    if (error) {
      throw new Error(mensajeError(error));
    }
    return (data?.length ?? 0) > 0;
  }
}
