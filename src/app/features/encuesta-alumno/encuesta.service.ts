import { inject, Injectable } from '@angular/core';
import { Observable, forkJoin, of } from 'rxjs';
import { BORRADOR_API, ENCUESTA_API } from '../../core/api/api.tokens';
import {
  BorradorEncuesta,
  CalificacionEncuesta,
  ComentarioEncuesta,
  EnvioEncuesta,
  FormularioEncuesta,
} from '../../core/models/domain.models';

export type DatosEnvio = Omit<EnvioEncuesta, 'idempotenciaClave'>;

@Injectable({ providedIn: 'root' })
export class EncuestaService {
  private readonly encuestaApi = inject(ENCUESTA_API);
  private readonly borradorApi = inject(BORRADOR_API);
  private idempotenciaClave: string | null = null;

  cargarFormulario(): Observable<FormularioEncuesta> {
    return this.encuestaApi.cargarFormularioEncuesta();
  }

  verificarSesiones(sesionIds: number[]): Observable<boolean[]> {
    if (sesionIds.length === 0) {
      return of([]);
    }
    return forkJoin(sesionIds.map((sesionId) => this.encuestaApi.sesionAbierta(sesionId)));
  }

  claveBorrador(formulario: FormularioEncuesta): string {
    return this.borradorApi.clave(this.grupoId(formulario.grupoClave), this.sesionIds(formulario));
  }

  leerBorrador(clave: string, formulario: FormularioEncuesta): BorradorEncuesta | null {
    const borrador = this.borradorApi.leer(clave);
    if (!borrador) {
      return null;
    }
    const sesiones = new Set(this.sesionIds(formulario));
    const preguntas = new Set(formulario.preguntas.map((pregunta) => pregunta.id));
    const celdas = new Set<string>();
    const calificaciones = borrador.calificaciones.filter((item) => {
      const celda = `${item.sesionId}:${item.preguntaId}`;
      const valida =
        sesiones.has(item.sesionId) &&
        preguntas.has(item.preguntaId) &&
        Number.isInteger(item.valor) &&
        item.valor >= 1 &&
        item.valor <= 10 &&
        !celdas.has(celda);
      celdas.add(celda);
      return valida;
    });
    const vistas = new Set<number>();
    const comentarios = borrador.comentarios
      .filter((item) => sesiones.has(item.sesionId) && typeof item.texto === 'string')
      .map((item) => ({ sesionId: item.sesionId, texto: item.texto.slice(0, 500) }))
      .filter((item) => {
        if (vistas.has(item.sesionId)) {
          return false;
        }
        vistas.add(item.sesionId);
        return true;
      });
    return { calificaciones, comentarios, guardadoEn: borrador.guardadoEn };
  }

  guardarBorrador(
    clave: string,
    calificaciones: CalificacionEncuesta[],
    comentarios: ComentarioEncuesta[],
  ): void {
    const borrador: BorradorEncuesta = {
      calificaciones,
      comentarios,
      guardadoEn: new Date().toISOString(),
    };
    this.borradorApi.guardar(clave, borrador);
  }

  limpiarBorrador(clave: string): void {
    this.borradorApi.limpiar(clave);
  }

  enviar(datos: DatosEnvio): Observable<{ encuestasRegistradas: number }> {
    this.idempotenciaClave ??= this.nuevaClave();
    const envio: EnvioEncuesta = { ...datos, idempotenciaClave: this.idempotenciaClave };
    return this.encuestaApi.enviarEncuesta(envio);
  }

  consumirClave(): void {
    this.idempotenciaClave = null;
  }

  private sesionIds(formulario: FormularioEncuesta): number[] {
    return formulario.sesiones.map((sesion) => sesion.sesionId);
  }

  private grupoId(grupoClave: string): number {
    let hash = 2166136261;
    for (let indice = 0; indice < grupoClave.length; indice += 1) {
      hash ^= grupoClave.charCodeAt(indice);
      hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
  }

  private nuevaClave(): string {
    if (typeof globalThis.crypto?.randomUUID === 'function') {
      return globalThis.crypto.randomUUID();
    }
    const bytes = new Uint8Array(16);
    globalThis.crypto.getRandomValues(bytes);
    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  }
}
