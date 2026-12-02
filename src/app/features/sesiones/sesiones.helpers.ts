import { AbstractControl, ValidationErrors } from '@angular/forms';
import { SesionEstado } from '../../core/models/domain.models';

export interface PeriodoForm {
  inicioFecha: string;
  inicioHora: string;
  finFecha: string;
  finHora: string;
}

export function fechaHora(fecha: string, hora: string): string {
  return `${fecha}T${hora}:00`;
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

export function etiquetaEstado(estado: SesionEstado): string {
  if (estado === 'abierta') {
    return 'Abierta';
  }
  if (estado === 'programada') {
    return 'Programada';
  }
  return 'Cerrada';
}

export function claseEstado(estado: SesionEstado): string {
  if (estado === 'abierta') {
    return 'badge badge--success';
  }
  if (estado === 'programada') {
    return 'badge badge--warning';
  }
  return 'badge';
}

export function formatearFecha(valor: string): string {
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) {
    return valor || '—';
  }
  return fecha.toLocaleDateString('es-MX', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function formatearHora(valor: string): string {
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) {
    return valor || '—';
  }
  return fecha.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
}

export function rangoHorario(inicio: string, fin: string): string {
  return `${formatearHora(inicio)} – ${formatearHora(fin)}`;
}

export function porcentajeParticipacion(participantes: number, total: number): number {
  if (!total || total < 0 || participantes < 0) {
    return 0;
  }
  return Math.min(100, Math.round((participantes / total) * 100));
}
