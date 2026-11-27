import { Component, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { DatosDialogoCatalogo, ResultadoCatalogo, TipoCatalogo } from '../catalogos.models';

type FormularioCatalogo = FormGroup<{
  clave: FormControl<string>;
  nombre: FormControl<string>;
  apellidos: FormControl<string>;
  activo: FormControl<boolean>;
}>;

@Component({
  selector: 'app-catalogo-form-dialog',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatCheckboxModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
  ],
  template: `
    <h2 mat-dialog-title>{{ titulo }}</h2>
    <mat-dialog-content>
      <form [formGroup]="formulario" (ngSubmit)="guardar()" aria-label="Formulario del catálogo">
        <mat-form-field appearance="outline" class="campo-completo">
          <mat-label>Clave</mat-label>
          <input matInput formControlName="clave" autocomplete="off" maxlength="30" />
          @if (mensaje('clave')) {
            <mat-error>{{ mensaje('clave') }}</mat-error>
          }
        </mat-form-field>

        <mat-form-field appearance="outline" class="campo-completo">
          <mat-label>Nombre</mat-label>
          <input matInput formControlName="nombre" autocomplete="off" maxlength="80" />
          @if (mensaje('nombre')) {
            <mat-error>{{ mensaje('nombre') }}</mat-error>
          }
        </mat-form-field>

        @if (mostrarApellidos) {
          <mat-form-field appearance="outline" class="campo-completo">
            <mat-label>Apellidos</mat-label>
            <input matInput formControlName="apellidos" autocomplete="off" maxlength="120" />
            @if (mensaje('apellidos')) {
              <mat-error>{{ mensaje('apellidos') }}</mat-error>
            }
          </mat-form-field>
        }

        <mat-checkbox formControlName="activo">Registro activo</mat-checkbox>
      </form>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" (click)="cancelar()">Cancelar</button>
      <button mat-flat-button type="button" color="primary" (click)="guardar()">Guardar</button>
    </mat-dialog-actions>
  `,
  styles: [
    `
      form { display: grid; gap: 0.25rem; min-width: min(30rem, 80vw); padding-top: 0.5rem; }
      .campo-completo { width: 100%; }
      mat-checkbox { margin: 0.5rem 0; }
    `,
  ],
})
export class CatalogoFormDialogComponent {
  readonly datos = inject<DatosDialogoCatalogo>(MAT_DIALOG_DATA);
  private readonly referencia = inject(MatDialogRef<CatalogoFormDialogComponent, ResultadoCatalogo | undefined>);

  readonly formulario: FormularioCatalogo = new FormGroup({
    clave: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(/^[A-Za-z0-9._-]{3,30}$/)],
    }),
    nombre: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(3)],
    }),
    apellidos: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(3)],
    }),
    activo: new FormControl(true, { nonNullable: true }),
  });

  private readonly etiquetas: Record<TipoCatalogo, string> = {
    profesores: 'profesor',
    materias: 'materia',
    grupos: 'grupo',
    alumnos: 'alumno',
  };

  constructor() {
    if (!this.mostrarApellidos) {
      this.formulario.controls.apellidos.clearValidators();
      this.formulario.controls.apellidos.updateValueAndValidity();
    }
    const entidad = this.datos.entidad;
    if (entidad) {
      this.formulario.patchValue({
        clave: entidad.clave,
        nombre: entidad.nombre,
        apellidos: entidad.apellidos ?? '',
        activo: entidad.activo,
      });
    }
    this.formulario.controls.activo.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.formulario.markAsTouched());
  }

  get mostrarApellidos(): boolean {
    return this.datos.tipo === 'profesores' || this.datos.tipo === 'alumnos';
  }

  get titulo(): string {
    const accion = this.datos.entidad ? 'Editar' : 'Nuevo';
    return `${accion} ${this.etiquetas[this.datos.tipo]}`;
  }

  mensaje(control: 'clave' | 'nombre' | 'apellidos'): string {
    const campo = this.formulario.controls[control];
    if (!campo.touched || !campo.invalid) {
      return '';
    }
    if (campo.hasError('required')) {
      return 'Este campo es obligatorio.';
    }
    if (campo.hasError('pattern')) {
      return 'La clave debe tener entre 3 y 30 caracteres, sin espacios.';
    }
    return 'Debe tener al menos 3 caracteres.';
  }

  guardar(): void {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
    const valores = this.formulario.getRawValue();
    this.referencia.close({
      id: this.datos.entidad?.id,
      clave: valores.clave.trim(),
      nombre: valores.nombre.trim(),
      apellidos: this.mostrarApellidos ? valores.apellidos.trim() : '',
      activo: valores.activo,
    });
  }

  cancelar(): void {
    this.referencia.close(undefined);
  }
}
