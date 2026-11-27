import { Component, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { SelectOption } from '../../../core/models/api.models';
import { CuentaNueva, Role } from '../../../core/models/domain.models';
import { DatosDialogoCuenta } from '../catalogos.models';

type FormularioCuenta = FormGroup<{
  rol: FormControl<Role>;
  personaId: FormControl<number | null>;
  clave: FormControl<string>;
  contrasenaInicial: FormControl<string>;
}>;

@Component({
  selector: 'app-cuenta-form-dialog',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
  ],
  template: `
    <h2 mat-dialog-title>Nueva cuenta de acceso</h2>
    <mat-dialog-content>
      <form [formGroup]="formulario" (ngSubmit)="guardar()" aria-label="Formulario de cuenta">
        <mat-form-field appearance="outline" class="campo-completo">
          <mat-label>Rol</mat-label>
          <mat-select formControlName="rol">
            @for (rol of roles; track rol) {
              <mat-option [value]="rol">{{ etiquetaRol(rol) }}</mat-option>
            }
          </mat-select>
        </mat-form-field>

        @if (rol !== 'ADMIN') {
          <mat-form-field appearance="outline" class="campo-completo">
            <mat-label>{{ etiquetaPersona }}</mat-label>
            <mat-select formControlName="personaId">
              @for (persona of personas; track persona.value) {
                <mat-option [value]="persona.value">{{ persona.label }}</mat-option>
              }
            </mat-select>
            @if (mensaje('personaId')) {
              <mat-error>{{ mensaje('personaId') }}</mat-error>
            }
          </mat-form-field>
        }

        <mat-form-field appearance="outline" class="campo-completo">
          <mat-label>Clave de usuario</mat-label>
          <input matInput formControlName="clave" autocomplete="off" maxlength="30" />
          @if (mensaje('clave')) {
            <mat-error>{{ mensaje('clave') }}</mat-error>
          }
        </mat-form-field>

        <mat-form-field appearance="outline" class="campo-completo">
          <mat-label>Contraseña inicial</mat-label>
          <input matInput formControlName="contrasenaInicial" type="password" autocomplete="new-password" />
          <mat-hint>Mínimo 8 caracteres. No se volverá a mostrar después de guardarla.</mat-hint>
          @if (mensaje('contrasenaInicial')) {
            <mat-error>{{ mensaje('contrasenaInicial') }}</mat-error>
          }
        </mat-form-field>
      </form>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" (click)="cancelar()">Cancelar</button>
      <button mat-flat-button type="button" color="primary" (click)="guardar()">Crear cuenta</button>
    </mat-dialog-actions>
  `,
  styles: [
    `
      form { display: grid; gap: 0.25rem; min-width: min(30rem, 80vw); padding-top: 0.5rem; }
      .campo-completo { width: 100%; }
    `,
  ],
})
export class CuentaFormDialogComponent {
  readonly datos = inject<DatosDialogoCuenta>(MAT_DIALOG_DATA);
  private readonly referencia = inject(MatDialogRef<CuentaFormDialogComponent, CuentaNueva | undefined>);

  readonly roles: Role[] = ['ALUMNO', 'PROFESOR', 'ADMIN'];

  readonly formulario: FormularioCuenta = new FormGroup({
    rol: new FormControl<Role>('ALUMNO', { nonNullable: true, validators: [Validators.required] }),
    personaId: new FormControl<number | null>(null, { validators: [Validators.required] }),
    clave: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(/^[A-Za-z0-9._-]{3,30}$/)],
    }),
    contrasenaInicial: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(8)],
    }),
  });

  constructor() {
    if (this.datos.rol) {
      this.formulario.controls.rol.setValue(this.datos.rol);
    }
    if (this.datos.personaId !== undefined) {
      this.formulario.controls.personaId.setValue(this.datos.personaId);
    }
    this.formulario.controls.rol.valueChanges.pipe(takeUntilDestroyed()).subscribe((rol) => {
      const persona = this.formulario.controls.personaId;
      persona.setValue(null);
      if (rol === 'ADMIN') {
        persona.clearValidators();
      } else {
        persona.setValidators(Validators.required);
      }
      persona.updateValueAndValidity();
    });
  }

  get rol(): Role {
    return this.formulario.controls.rol.value;
  }

  get etiquetaPersona(): string {
    return this.rol === 'PROFESOR' ? 'Profesor' : 'Alumno';
  }

  get personas(): SelectOption[] {
    return this.rol === 'PROFESOR' ? this.datos.profesores : this.datos.alumnos;
  }

  etiquetaRol(rol: Role): string {
    const etiquetas: Record<Role, string> = {
      ALUMNO: 'Alumno',
      PROFESOR: 'Profesor',
      ADMIN: 'Administrador',
    };
    return etiquetas[rol];
  }

  mensaje(control: 'personaId' | 'clave' | 'contrasenaInicial'): string {
    const campo = this.formulario.controls[control];
    if (!campo.touched || !campo.invalid) {
      return '';
    }
    if (campo.hasError('required')) {
      return control === 'personaId' ? 'Selecciona la persona vinculada.' : 'Este campo es obligatorio.';
    }
    if (campo.hasError('pattern')) {
      return 'La clave debe tener entre 3 y 30 caracteres, sin espacios.';
    }
    return 'La contraseña inicial debe tener al menos 8 caracteres.';
  }

  guardar(): void {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
    const valores = this.formulario.getRawValue();
    const personaId = valores.rol === 'ADMIN' ? 0 : valores.personaId;
    if (personaId === null) {
      this.formulario.controls.personaId.markAsTouched();
      return;
    }
    this.referencia.close({
      clave: valores.clave.trim(),
      contrasenaInicial: valores.contrasenaInicial,
      rol: valores.rol,
      personaId,
    });
  }

  cancelar(): void {
    this.referencia.close(undefined);
  }
}
