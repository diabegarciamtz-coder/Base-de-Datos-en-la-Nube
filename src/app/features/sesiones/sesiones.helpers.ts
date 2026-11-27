import { DestroyRef, Signal, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, ValidationErrors } from '@angular/forms';
import { timer } from 'rxjs';
import { SesionesApi } from '../../core/api/api.tokens';
import { Sesion, SesionEstado } from '../../core/models/domain.models';

export interface PeriodoForm {
  inicioFecha: string;
  inicioHora: string;
  finFecha: string;
  finHora: string;
}

export function mensajeApi(error: unknown, fallback: string): string {
  if (typeof error === 'object' && error !== null && 'error' in error) {
    const cuerpo = (error as { error?: unknown }).error;
    if (typeof cuerpo === 'object' && cuerpo !== null && 'message' in cuerpo) {
      const mensaje = (cuerpo as { message?: unknown }).message;
      if (typeof mensaje === 'string' && mensaje.trim()) {
        return mensaje;
      }
    }
  }
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }
  if (typeof error === 'object' && error !== null && 'message' in error) {
    const mensaje = (error as { message?: unknown }).message;
    if (typeof mensaje === 'string' && mensaje.trim()) {
      return mensaje;
    }
  }
  return fallback;
}

export function fechaHora(fecha: string, hora: string): string {
  return `${fecha}T${hora}:00`;
}

export function finSesion(sesion: Sesion): number {
  return new Date(sesion.fin).getTime();
}

export function estadoEnMomento(sesion: Sesion, ahoraMs: number): SesionEstado {
  const fin = finSesion(sesion);
  if (sesion.estado === 'ABIERTA' && Number.isFinite(fin) && fin <= ahoraMs) {
    return 'CERRADA';
  }
  return sesion.estado;
}

export function etiquetaEstado(estado: SesionEstado): string {
  if (estado === 'ABIERTA') {
    return 'Abierta';
  }
  if (estado === 'PROGRAMADA') {
    return 'Programada';
  }
  return 'Cerrada';
}

export function claseEstado(estado: SesionEstado): string {
  if (estado === 'ABIERTA') {
    return 'badge badge--success';
  }
  if (estado === 'PROGRAMADA') {
    return 'badge badge--warning';
  }
  return 'badge';
}

export function formatearFecha(valor: string): string {
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) {
    return valor || '—';
  }
  return `${fecha.toLocaleDateString('es-ES')} ${fecha.toLocaleTimeString('es-ES', {
    hour: '2-digit',
    minute: '2-digit',
  })}`;
}

export function formatearHora(ms: number): string {
  return new Date(ms).toLocaleTimeString('es-ES', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function porcentajeParticipacion(participantes: number, total: number): number {
  if (!total || total < 0 || participantes < 0) {
    return 0;
  }
  return Math.min(100, Math.round((participantes / total) * 100));
}

export function validarPeriodo(control: AbstractControl): ValidationErrors | null {
  const valores = control.value as Partial<PeriodoForm> | null;
  const inicio = new Date(fechaHora(valores?.inicioFecha ?? '', valores?.inicioHora ?? '')).getTime();
  const fin = new Date(fechaHora(valores?.finFecha ?? '', valores?.finHora ?? '')).getTime();
  if (!Number.isFinite(inicio) || !Number.isFinite(fin) || fin <= inicio) {
    return { periodoInvalido: true };
  }
  return null;
}

export function crearRelojServidor(api: SesionesApi, destroyRef: DestroyRef): Signal<number> {
  const desfaseMs = signal(0);
  const ahoraMs = signal(Date.now());

  api.horaServidor()
    .pipe(takeUntilDestroyed(destroyRef))
    .subscribe({
      next: (hora) => {
        const servidor = new Date(hora).getTime();
        if (Number.isFinite(servidor)) {
          desfaseMs.set(servidor - Date.now());
          ahoraMs.set(servidor);
        }
      },
      error: () => {
        desfaseMs.set(0);
        ahoraMs.set(Date.now());
      },
    });

  timer(0, 1000)
    .pipe(takeUntilDestroyed(destroyRef))
    .subscribe(() => ahoraMs.set(Date.now() + desfaseMs()));

  return ahoraMs.asReadonly();
}
