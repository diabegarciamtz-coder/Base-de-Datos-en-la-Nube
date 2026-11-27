import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { DatosConfirmacion } from '../catalogos.models';

@Component({
  selector: 'app-confirmacion-dialog',
  imports: [MatButtonModule, MatDialogModule],
  template: `
    <h2 mat-dialog-title>{{ datos.titulo }}</h2>
    <mat-dialog-content>
      <p>{{ datos.mensaje }}</p>
      @if (datos.advertencia) {
        <p class="advertencia">{{ datos.advertencia }}</p>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" (click)="cerrar(false)">Cancelar</button>
      <button
        mat-flat-button
        type="button"
        [color]="datos.peligro ? 'warn' : 'primary'"
        (click)="cerrar(true)"
      >
        {{ datos.etiquetaConfirmar }}
      </button>
    </mat-dialog-actions>
  `,
  styles: [
    `
      .advertencia {
        padding: 0.75rem 1rem;
        border-radius: var(--radius-sm);
        background: var(--warning-soft);
        color: var(--warning);
        border: 1px solid #fedf89;
      }
    `,
  ],
})
export class ConfirmacionDialogComponent {
  readonly datos = inject<DatosConfirmacion>(MAT_DIALOG_DATA);
  private readonly referencia = inject(MatDialogRef<ConfirmacionDialogComponent, boolean>);

  cerrar(resultado: boolean): void {
    this.referencia.close(resultado);
  }
}
