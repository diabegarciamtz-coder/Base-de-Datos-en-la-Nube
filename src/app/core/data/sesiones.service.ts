import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { NuevaSesion, ParticipacionResumen, SesionEvento, SesionResumen } from '../models/domain.models';
import { ApiService, mensajeError } from '../services/api.service';

@Injectable({ providedIn: 'root' })
export class SesionesService {
  private readonly api = inject(ApiService);

  async listar(): Promise<SesionResumen[]> {
    try { return await firstValueFrom(this.api.get<SesionResumen[]>('/sesiones')); }
    catch (e) { throw new Error(mensajeError(e), { cause: e }); }
  }
  async obtener(idSesion: number): Promise<SesionResumen | null> {
    try { return await firstValueFrom(this.api.get<SesionResumen | null>(`/sesiones/${idSesion}`)); }
    catch (e) { throw new Error(mensajeError(e), { cause: e }); }
  }
  async participaciones(idSesion: number): Promise<ParticipacionResumen[]> {
    try { return await firstValueFrom(this.api.get<ParticipacionResumen[]>(`/sesiones/${idSesion}/participaciones`)); }
    catch (e) { throw new Error(mensajeError(e), { cause: e }); }
  }
  async eventos(idSesion: number): Promise<SesionEvento[]> {
    try { return await firstValueFrom(this.api.get<SesionEvento[]>(`/sesiones/${idSesion}/eventos`)); }
    catch (e) { throw new Error(mensajeError(e), { cause: e }); }
  }
  async crear(input: NuevaSesion): Promise<number> {
    try { const r = await firstValueFrom(this.api.post<{ id_sesion: number }>('/sesiones', input)); return r.id_sesion; }
    catch (e) { throw new Error(mensajeError(e), { cause: e }); }
  }
  async abrir(idSesion: number): Promise<void> {
    try { await firstValueFrom(this.api.post(`/sesiones/${idSesion}/abrir`, {})); }
    catch (e) { throw new Error(mensajeError(e), { cause: e }); }
  }
  async cerrar(idSesion: number): Promise<void> {
    try { await firstValueFrom(this.api.post(`/sesiones/${idSesion}/cerrar`, {})); }
    catch (e) { throw new Error(mensajeError(e), { cause: e }); }
  }
}
