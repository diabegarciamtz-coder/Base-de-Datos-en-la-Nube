import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Grupo, Imparticion, ImparticionDetalle, Materia, Profesor } from '../models/domain.models';
import { ApiService, mensajeError } from '../services/api.service';

@Injectable({ providedIn: 'root' })
export class CatalogosService {
  private readonly api = inject(ApiService);

  async materias(incluirInactivas = true): Promise<Materia[]> {
    try { return await firstValueFrom(this.api.get<Materia[]>(`/catalogos/materias?incluirInactivas=${incluirInactivas}`)); }
    catch (e) { throw new Error(mensajeError(e), { cause: e }); }
  }
  async guardarMateria(input: { id_materia?: number; nombre: string; activo?: boolean }): Promise<Materia> {
    try { return await firstValueFrom(this.api.post<Materia>('/catalogos/materias', input)); }
    catch (e) { throw new Error(mensajeError(e), { cause: e }); }
  }
  async cambiarActivoMateria(id: number, activo: boolean): Promise<void> {
    try { await firstValueFrom(this.api.patch(`/catalogos/materias/${id}/activo`, { activo })); }
    catch (e) { throw new Error(mensajeError(e), { cause: e }); }
  }

  async profesores(incluirInactivos = true): Promise<Profesor[]> {
    try { return await firstValueFrom(this.api.get<Profesor[]>(`/catalogos/profesores?incluirInactivas=${incluirInactivos}`)); }
    catch (e) { throw new Error(mensajeError(e), { cause: e }); }
  }
  async guardarProfesor(input: { id_profesor?: number; nombre: string; apellidos: string; activo?: boolean }): Promise<Profesor> {
    try { return await firstValueFrom(this.api.post<Profesor>('/catalogos/profesores', input)); }
    catch (e) { throw new Error(mensajeError(e), { cause: e }); }
  }
  async cambiarActivoProfesor(id: number, activo: boolean): Promise<void> {
    try { await firstValueFrom(this.api.patch(`/catalogos/profesores/${id}/activo`, { activo })); }
    catch (e) { throw new Error(mensajeError(e), { cause: e }); }
  }

  async grupos(incluirInactivos = true): Promise<Grupo[]> {
    try { return await firstValueFrom(this.api.get<Grupo[]>(`/catalogos/grupos?incluirInactivas=${incluirInactivos}`)); }
    catch (e) { throw new Error(mensajeError(e), { cause: e }); }
  }
  async guardarGrupo(input: { id_grupo?: number; clave: string; num_alumnos: number; activo?: boolean }): Promise<Grupo> {
    try { return await firstValueFrom(this.api.post<Grupo>('/catalogos/grupos', input)); }
    catch (e) { throw new Error(mensajeError(e), { cause: e }); }
  }
  async cambiarActivoGrupo(id: number, activo: boolean): Promise<void> {
    try { await firstValueFrom(this.api.patch(`/catalogos/grupos/${id}/activo`, { activo })); }
    catch (e) { throw new Error(mensajeError(e), { cause: e }); }
  }

  async imparticiones(): Promise<ImparticionDetalle[]> {
    try { return await firstValueFrom(this.api.get<ImparticionDetalle[]>('/catalogos/imparticiones')); }
    catch (e) { throw new Error(mensajeError(e), { cause: e }); }
  }
  async crearImparticion(input: Omit<Imparticion, 'id_imparticion' | 'activo'>): Promise<Imparticion> {
    try { return await firstValueFrom(this.api.post<Imparticion>('/catalogos/imparticiones', input)); }
    catch (e) { throw new Error(mensajeError(e), { cause: e }); }
  }
  async cambiarActivoImparticion(id: number, activo: boolean): Promise<void> {
    try { await firstValueFrom(this.api.patch(`/catalogos/imparticiones/${id}/activo`, { activo })); }
    catch (e) { throw new Error(mensajeError(e), { cause: e }); }
  }
  async eliminarImparticion(id: number): Promise<void> {
    try { await firstValueFrom(this.api.delete(`/catalogos/imparticiones/${id}`)); }
    catch (e) { throw new Error(mensajeError(e), { cause: e }); }
  }
  async reasignarImparticion(id: number, input: { id_grupo: number; id_profesor: number; id_materia: number }): Promise<Imparticion> {
    try { return await firstValueFrom(this.api.put<Imparticion>(`/catalogos/imparticiones/${id}`, input)); }
    catch (e) { throw new Error(mensajeError(e), { cause: e }); }
  }
  async asignacionExiste(id_grupo: number, id_profesor: number, id_materia: number): Promise<boolean> {
    try { const r = await firstValueFrom(this.api.get<{ existe: boolean }>(`/catalogos/imparticiones/existe?id_grupo=${id_grupo}&id_profesor=${id_profesor}&id_materia=${id_materia}`)); return r.existe; }
    catch (e) { throw new Error(mensajeError(e), { cause: e }); }
  }
  async tieneRespuestas(id_imparticion: number): Promise<boolean> {
    try { const r = await firstValueFrom(this.api.get<{ tiene: boolean }>(`/catalogos/imparticiones/${id_imparticion}/tiene-respuestas`)); return r.tiene; }
    catch (e) { throw new Error(mensajeError(e), { cause: e }); }
  }
}
