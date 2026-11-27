import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { AuthService } from '../../core/auth/auth.service';
import { NotificationService } from '../../core/services/notification.service';

@Component({
  selector: 'app-cambiar-contrasena',
  imports: [ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatInputModule],
  template: `
    <section class="card">
      <h1>Cambiar contraseña</h1>
      <p class="subtitulo">Actualiza tu contraseña de acceso. No se mostrará después de guardarse.</p>

      <form [formGroup]="form" (ngSubmit)="guardar()">
        <mat-form-field appearance="outline">
          <mat-label>Contraseña actual</mat-label>
          <input matInput type="password" formControlName="actual" autocomplete="current-password" />
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Nueva contraseña</mat-label>
          <input matInput type="password" formControlName="nueva" autocomplete="new-password" />
          @if (form.controls.nueva.touched && form.controls.nueva.invalid) {
            <mat-error>Debe tener al menos 8 caracteres.</mat-error>
          }
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Confirmar nueva contraseña</mat-label>
          <input matInput type="password" formControlName="confirmacion" autocomplete="new-password" />
          @if (form.hasError('coinciden') && form.controls.confirmacion.touched) {
            <mat-error>Las contraseñas no coinciden.</mat-error>
          }
        </mat-form-field>

        @if (error()) {
          <p class="error" role="alert">{{ error() }}</p>
        }

        <button class="btn" type="submit" [disabled]="form.invalid || guardando()">
          {{ guardando() ? 'Guardando…' : 'Guardar contraseña' }}
        </button>
      </form>
    </section>
  `,
  styles: [
    `
      .card { max-width: 520px; margin: 0 auto; }
      .subtitulo { color: var(--text-muted); margin-top: 0; }
      form { display: grid; gap: 4px; margin-top: 20px; }
      .btn { justify-self: start; margin-top: 12px; }
      .error { color: var(--danger); font-size: 14px; }
    `,
  ],
})
export class CambiarContrasenaComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly notifications = inject(NotificationService);

  readonly guardando = signal(false);
  readonly error = signal('');

  readonly form = this.fb.nonNullable.group(
    {
      actual: ['', Validators.required],
      nueva: ['', [Validators.required, Validators.minLength(8)]],
      confirmacion: ['', [Validators.required, Validators.minLength(8)]],
    },
    { validators: (group) => (group.value.nueva === group.value.confirmacion ? null : { coinciden: true }) },
  );

  guardar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.error.set('');
    this.guardando.set(true);
    const { actual, nueva } = this.form.getRawValue();
    this.auth.cambiarContrasena(actual, nueva).subscribe({
      next: () => {
        this.guardando.set(false);
        this.form.reset();
        this.notifications.success('Contraseña actualizada correctamente.');
      },
      error: (error: Error) => {
        this.guardando.set(false);
        this.error.set(error.message || 'No fue posible actualizar la contraseña.');
      },
    });
  }
}
