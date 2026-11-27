import { HttpErrorResponse } from '@angular/common/http';

export function mensajeError(error: unknown, respuesta: string): string {
  if (error instanceof HttpErrorResponse) {
    const cuerpo = error.error as { message?: string } | null;
    return cuerpo?.message ?? respuesta;
  }
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }
  return respuesta;
}

export function esConflicto(error: unknown): boolean {
  return error instanceof HttpErrorResponse && error.status === 409;
}
