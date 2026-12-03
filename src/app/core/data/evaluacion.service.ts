import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ComentarioEntrada, EntradaSesion, EstadoParticipacion, RespuestaEntrada, ResultadoEnvio } from '../models/domain.models';
import { ApiService, mensajeError } from '../services/api.service';

const CLAVE_DISPOSITIVO = 'eval-docente-dispositivo';
const CLAVE_TOKEN = 'eval-docente-token';

export interface BorradorLocal {
  respuestas: Record<string, number>;
  comentarios: Record<string, string>;
  guardadoEn: string;
}

@Injectable({ providedIn: 'root' })
export class EvaluacionService {
  private readonly api = inject(ApiService);

  dispositivo(): string {
    let valor = localStorage.getItem(CLAVE_DISPOSITIVO);
    if (!valor) { valor = this.uuid(); localStorage.setItem(CLAVE_DISPOSITIVO, valor); }
    return valor;
  }
  leerToken(): string | null { return localStorage.getItem(CLAVE_TOKEN); }
  guardarToken(token: string): void { localStorage.setItem(CLAVE_TOKEN, token); }
  limpiarToken(): void { localStorage.removeItem(CLAVE_TOKEN); }

  private claveBorrador(token: string): string { return `eval-docente-borrador:${token}`; }
  leerBorrador(token: string): BorradorLocal | null {
    const raw = localStorage.getItem(this.claveBorrador(token));
    if (!raw) return null;
    try { return JSON.parse(raw) as BorradorLocal; } catch { return null; }
  }
  guardarBorrador(token: string, respuestas: Record<string, number>, comentarios: Record<string, string>): void {
    localStorage.setItem(this.claveBorrador(token), JSON.stringify({ respuestas, comentarios, guardadoEn: new Date().toISOString() } satisfies BorradorLocal));
  }
  limpiarBorrador(token: string): void { localStorage.removeItem(this.claveBorrador(token)); }

  async entrar(clave: string): Promise<EntradaSesion> {
    try {
      return await firstValueFrom(this.api.post<EntradaSesion>('/rpc/fn_entrar_sesion', { p_clave: clave, p_huella: this.dispositivo() }));
    } catch (e) { throw new Error(mensajeError(e), { cause: e }); }
  }

  async participacion(token: string): Promise<EstadoParticipacion> {
    try { return await firstValueFrom(this.api.post<EstadoParticipacion>('/rpc/fn_participacion', { p_token: token })); }
    catch (e) { throw new Error(mensajeError(e), { cause: e }); }
  }

  async enviar(token: string, respuestas: RespuestaEntrada[], comentarios: ComentarioEntrada[]): Promise<ResultadoEnvio> {
    for (const resp of respuestas) {
      if (resp.puntuacion == null || resp.puntuacion < 0 || resp.puntuacion > 10) {
        return { ok: false, codigo: 'PUNTUACION_INVALIDA', mensaje: 'Cada calificación debe ser un entero entre 0 y 10.' };
      }
    }
    if (respuestas.length === 0) {
      return { ok: false, codigo: 'CAMPOS_FALTANTES', mensaje: 'Por favor, selecciona una calificación para cada pregunta antes de enviar.' };
    }
    try {
      return await firstValueFrom(this.api.post<ResultadoEnvio>('/rpc/fn_enviar_encuesta', { p_token: token, p_respuestas: respuestas, p_comentarios: comentarios }));
    } catch (e) { throw new Error(mensajeError(e), { cause: e }); }
  }

  private uuid(): string {
    if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
    const bytes = new Uint8Array(16);
    globalThis.crypto.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }
}
