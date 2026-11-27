import { ErrorHandler, inject, Injectable } from '@angular/core';
import { NotificationService } from './notification.service';

@Injectable()
export class GlobalErrorHandler implements ErrorHandler {
  private readonly notifications = inject(NotificationService);

  handleError(error: unknown): void {
    console.error('[Sistema de Evaluación Docente]', error);
    this.notifications.error('Ocurrió un error inesperado. Intente de nuevo.');
  }
}
