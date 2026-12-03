import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Cuestionario, CuestionarioEstado, PreguntaInput } from '../models/domain.models';
import { ApiService, mensajeError } from '../services/api.service';

@Injectable({ providedIn: 'root' })
export class CuestionariosService {
  private readonly api = inject(ApiService);

  async listar(estado?: CuestionarioEstado): Promise<Cuestionario[]> {
    try { return await firstValueFrom(this.api.get<Cuestionario[]>(`/cuestionarios${estado ? `?estado=${estado}` : ''}`)); }
    catch (e) { throw new Error(mensajeError(e), { cause: e }); }
  }
  async obtener(id: number): Promise<Cuestionario> {
    try { return await firstValueFrom(this.api.get<Cuestionario>(`/cuestionarios/${id}`)); }
    catch (e) { throw new Error(mensajeError(e), { cause: e }); }
  }
  async crear(input: { nombre: string; version: number; estado: CuestionarioEstado; preguntas: PreguntaInput[] }): Promise<Cuestionario> {
    try { return await firstValueFrom(this.api.post<Cuestionario>('/cuestionarios', input)); }
    catch (e) { throw new Error(mensajeError(e), { cause: e }); }
  }
  async actualizar(id: number, input: { nombre: string; version: number; estado: CuestionarioEstado; preguntas: PreguntaInput[] }): Promise<Cuestionario> {
    try { return await firstValueFrom(this.api.put<Cuestionario>(`/cuestionarios/${id}`, input)); }
    catch (e) { throw new Error(mensajeError(e), { cause: e }); }
  }
  async cambiarEstado(id: number, estado: CuestionarioEstado): Promise<void> {
    try { await firstValueFrom(this.api.patch(`/cuestionarios/${id}/estado`, { estado })); }
    catch (e) { throw new Error(mensajeError(e), { cause: e }); }
  }
  async activo(): Promise<Cuestionario | null> {
    try { return await firstValueFrom(this.api.get<Cuestionario | null>('/cuestionarios/activo')); }
    catch (e) { throw new Error(mensajeError(e), { cause: e }); }
  }
}
