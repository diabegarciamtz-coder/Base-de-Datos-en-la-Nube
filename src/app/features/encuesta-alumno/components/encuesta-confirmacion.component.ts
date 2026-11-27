import { Component, inject } from '@angular/core';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';

@Component({
  selector: 'app-confirmacion-envio-dialog',
  imports: [MatDialogModule],
  template: `
    <h2 mat-dialog-title id="titulo-confirmar-envio">Confirmar envío</h2>
    <mat-dialog-content>
      <p>
        Al enviar la encuesta no podrás modificar tus respuestas. Revisa tus calificaciones y
        comentarios antes de continuar.
      </p>
      <p class="nota">Tus respuestas se registrarán de forma anónima.</p>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button type="button" class="btn btn--ghost" (click)="cancelar()">Cancelar</button>
      <button type="button" class="btn" (click)="confirmar()">Enviar encuesta</button>
    </mat-dialog-actions>
  `,
  styles: [
    `
      .nota { color: var(--text-muted); font-size: 14px; }
      mat-dialog-content p { margin: 0 0 0.75rem; }
      mat-dialog-actions { gap: 0.5rem; padding: 0 24px 20px; }
    `,
  ],
})
export class ConfirmacionEnvioDialogComponent {
  private readonly referencia = inject(MatDialogRef<ConfirmacionEnvioDialogComponent, boolean>);

  cancelar(): void {
    this.referencia.close(false);
  }

  confirmar(): void {
    this.referencia.close(true);
  }
}
