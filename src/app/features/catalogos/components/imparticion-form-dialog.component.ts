import { Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { Imparticion } from '../../../core/models/domain.models';
import { CatalogosService } from '../catalogos.service';
import { DatosDialogoImparticion } from '../catalogos.models';
import { esConflicto, mensajeError } from '../catalogos.util';

type FormularioImparticion = FormGroup<{
  grupoId: FormControl<number | null>;
  profesorId: FormControl<number | null>;
  materiaId: FormControl<number | null>;
}>;

@Component({
  selector: 'app-imparticion-form-dialog',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatSelectModule,
  ],
  template: `
    <h2 mat-dialog-title>Nueva impartición</h2>
    <mat-dialog-content>
      @if (error()) {
        <p class="notice notice--danger" role="alert">{{ error() }}</p>
      }
      <form [formGroup]="formulario" (ngSubmit)="guardar()" aria-label="Formulario de impartición">
        <mat-form-field appearance="outline" class="campo-completo">
          <mat-label>Grupo</mat-label>
          <mat-select formControlName="grupoId">
            @for (grupo of datos.grupos; track grupo.value) {
              <mat-option [value]="grupo.value">{{ grupo.label }}</mat-option>
            }
          </mat-select>
        </mat-form-field>

        <mat-form-field appearance="outline" class="campo-completo">
          <mat-label>Profesor</mat-label>
          <mat-select formControlName="profesorId">
            @for (profesor of datos.profesores; track profesor.value) {
              <mat-option [value]="profesor.value">{{ profesor.label }}</mat-option>
            }
          </mat-select>
        </mat-form-field>

        <mat-form-field appearance="outline" class="campo-completo">
          <mat-label>Materia</mat-label>
          <mat-select formControlName="materiaId">
            @for (materia of datos.materias; track materia.value) {
              <mat-option [value]="materia.value">{{ materia.label }}</mat-option>
            }
          </mat-select>
        </mat-form-field>
      </form>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" (click)="cancelar()">Cancelar</button>
      <button mat-flat-button type="button" color="primary" [disabled]="guardando()" (click)="guardar()">
        Guardar impartición
      </button>
    </mat-dialog-actions>
  `,
  styles: [
    `
      form { display: grid; gap: 0.25rem; min-width: min(30rem, 80vw); padding-top: 0.5rem; }
      .campo-completo { width: 100%; }
      .notice { margin: 0 0 0.75rem; }
    `,
  ],
})
export class ImparticionFormDialogComponent {
  readonly datos = inject<DatosDialogoImparticion>(MAT_DIALOG_DATA);
  private readonly servicio = inject(CatalogosService);
  private readonly referencia = inject(MatDialogRef<ImparticionFormDialogComponent, boolean>);

  readonly formulario: FormularioImparticion = new FormGroup({
    grupoId: new FormControl<number | null>(null, { validators: [Validators.required] }),
    profesorId: new FormControl<number | null>(null, { validators: [Validators.required] }),
    materiaId: new FormControl<number | null>(null, { validators: [Validators.required] }),
  });

  readonly guardando = signal(false);
  readonly error = signal('');

  guardar(): void {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      this.error.set('Selecciona un grupo, un profesor y una materia.');
      return;
    }
    const valores = this.formulario.getRawValue();
    if (valores.grupoId === null || valores.profesorId === null || valores.materiaId === null) {
      return;
    }
    const cuerpo: Omit<Imparticion, 'id'> = {
      grupoId: valores.grupoId,
      profesorId: valores.profesorId,
      materiaId: valores.materiaId,
      activo: true,
    };
    this.guardando.set(true);
    this.error.set('');
    this.servicio.crearImparticion(cuerpo).subscribe({
      next: () => {
        this.guardando.set(false);
        this.referencia.close(true);
      },
      error: (fallo: unknown) => {
        this.guardando.set(false);
        const mensaje = mensajeError(fallo, 'No se pudo crear la impartición.');
        this.error.set(esConflicto(fallo) ? `No se pudo crear la impartición: ${mensaje}` : mensaje);
      },
    });
  }

  cancelar(): void {
    this.referencia.close(false);
  }
}
