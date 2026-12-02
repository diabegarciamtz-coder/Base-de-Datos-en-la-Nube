import { inject, Injectable } from '@angular/core';
import {
  NuevaSesion,
  ParticipacionResumen,
  SesionEvento,
  SesionResumen,
} from '../models/domain.models';
import { mensajeError, SupabaseService } from '../services/supabase.service';

@Injectable({ providedIn: 'root' })
export class SesionesService {
  private readonly supabase = inject(SupabaseService);
  private readonly cliente = this.supabase.client;

  async listar(): Promise<SesionResumen[]> {
    const { data, error } = await this.cliente
      .from('v_sesion_resumen')
      .select('*')
      .order('inicio', { ascending: false });
    if (error) {
      throw new Error(mensajeError(error));
    }
    return (data ?? []) as SesionResumen[];
  }

  async obtener(idSesion: number): Promise<SesionResumen | null> {
    const { data, error } = await this.cliente
      .from('v_sesion_resumen')
      .select('*')
      .eq('id_sesion', idSesion)
      .maybeSingle<SesionResumen>();
    if (error) {
      throw new Error(mensajeError(error));
    }
    return data;
  }

  async participaciones(idSesion: number): Promise<ParticipacionResumen[]> {
    const { data, error } = await this.cliente
      .from('v_participacion')
      .select('*')
      .eq('id_sesion', idSesion)
      .order('numero');
    if (error) {
      throw new Error(mensajeError(error));
    }
    return (data ?? []) as ParticipacionResumen[];
  }

  async eventos(idSesion: number): Promise<SesionEvento[]> {
    const { data, error } = await this.cliente
      .from('sesion_evento')
      .select('*')
      .eq('id_sesion', idSesion)
      .order('fecha', { ascending: true });
    if (error) {
      throw new Error(mensajeError(error));
    }
    return (data ?? []) as SesionEvento[];
  }

  async crear(input: NuevaSesion): Promise<number> {
    const { data, error } = await this.cliente.rpc('fn_crear_sesion', {
      p_id_grupo: input.id_grupo,
      p_id_cuestionario: input.id_cuestionario,
      p_inicio: input.inicio,
      p_fin: input.fin,
    });
    if (error) {
      throw new Error(mensajeError(error));
    }
    const fila = data as { id_sesion?: number } | null;
    if (!fila?.id_sesion) {
      throw new Error('La sesión se creó, pero no se recibió su identificador.');
    }
    return fila.id_sesion;
  }

  async abrir(idSesion: number): Promise<void> {
    const { error } = await this.cliente.rpc('fn_abrir_sesion', { p_id_sesion: idSesion });
    if (error) {
      throw new Error(mensajeError(error));
    }
  }

  async cerrar(idSesion: number): Promise<void> {
    const { error } = await this.cliente.rpc('fn_cerrar_sesion', { p_id_sesion: idSesion });
    if (error) {
      throw new Error(mensajeError(error));
    }
  }
}
