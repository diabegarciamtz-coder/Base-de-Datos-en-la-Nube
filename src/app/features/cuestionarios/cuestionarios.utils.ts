import { HttpErrorResponse } from '@angular/common/http';
import { CuestionarioEstado } from '../../core/models/domain.models';

export const ESTADOS_CUESTIONARIO: readonly CuestionarioEstado[] = ['BORRADOR', 'ACTIVO', 'ARCHIVADO'];

export function estadoDesdeTexto(valor: string): CuestionarioEstado | '' {
  return ESTADOS_CUESTIONARIO.find((estado) => estado === valor) ?? '';
}

export function etiquetaEstado(estado: CuestionarioEstado): string {
  const etiquetas: Record<CuestionarioEstado, string> = {
    BORRADOR: 'Borrador',
    ACTIVO: 'Activo',
    ARCHIVADO: 'Archivado',
  };
  return etiquetas[estado];
}

export function siguienteEstado(estado: CuestionarioEstado): CuestionarioEstado {
  if (estado === 'BORRADOR') {
    return 'ACTIVO';
  }
  if (estado === 'ACTIVO') {
    return 'ARCHIVADO';
  }
  return 'BORRADOR';
}

export function idDesdeRuta(valor: string | null): number | null {
  if (valor === null || valor.trim() === '') {
    return null;
  }
  const id = Number(valor);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export function mensajeError(error: unknown, fallback: string): string {
  if (error instanceof HttpErrorResponse) {
    const cuerpo = error.error as { message?: string } | null;
    return cuerpo?.message ?? fallback;
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}
