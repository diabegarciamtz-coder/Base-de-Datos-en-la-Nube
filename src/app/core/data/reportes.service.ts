import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { FiltroReporte, OpcionProfesor, ReporteProfesor } from '../models/domain.models';
import { ApiService, mensajeError } from '../services/api.service';

export interface OpcionSesionReporte {
  id_sesion: number;
  id_grupo: number;
  grupo: string;
  materia: string;
  fecha: string;
}

@Injectable({ providedIn: 'root' })
export class ReportesService {
  private readonly api = inject(ApiService);

  async profesores(): Promise<OpcionProfesor[]> {
    try { return await firstValueFrom(this.api.get<OpcionProfesor[]>('/reportes/profesores')); }
    catch (e) { throw new Error(mensajeError(e), { cause: e }); }
  }
  async sesiones(idProfesor: number): Promise<OpcionSesionReporte[]> {
    try { return await firstValueFrom(this.api.get<OpcionSesionReporte[]>(`/reportes/sesiones?idProfesor=${idProfesor}`)); }
    catch (e) { throw new Error(mensajeError(e), { cause: e }); }
  }
  async generar(filtro: FiltroReporte): Promise<ReporteProfesor> {
    try { return await firstValueFrom(this.api.post<ReporteProfesor>('/reportes/generar', filtro)); }
    catch (e) { throw new Error(mensajeError(e), { cause: e }); }
  }
}
