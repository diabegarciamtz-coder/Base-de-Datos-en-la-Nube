import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { AuthService } from '../../core/auth/auth.service';
import { NotificationService } from '../../core/services/notification.service';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatInputModule],
  template: `
    <main class="login-page" id="contenido-principal">
      <section class="login-card">
        <p class="institucion">Universidad del Norte de Guanajuato</p>
        <h1>Iniciar sesión</h1>

        <form [formGroup]="form" (ngSubmit)="ingresar()" novalidate>
          <mat-form-field appearance="outline">
            <mat-label>Clave</mat-label>
            <input
              matInput
              id="clave"
              formControlName="clave"
              autocomplete="username"
              maxlength="30"
            />
            @if (form.controls.clave.touched && form.controls.clave.invalid) {
              <mat-error>Ingresa una clave válida.</mat-error>
            }
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Contraseña</mat-label>
            <input
              matInput
              id="contrasena"
              [type]="mostrarContrasena() ? 'text' : 'password'"
              formControlName="contrasena"
              autocomplete="current-password"
            />
            <button
              mat-button
              matSuffix
              type="button"
              [attr.aria-label]="mostrarContrasena() ? 'Ocultar contraseña' : 'Mostrar contraseña'"
              (click)="alternarContrasena()"
            >
              {{ mostrarContrasena() ? 'Ocultar' : 'Mostrar' }}
            </button>
            @if (form.controls.contrasena.touched && form.controls.contrasena.invalid) {
              <mat-error>Ingresa tu contraseña.</mat-error>
            }
          </mat-form-field>

          @if (error()) {
            <p class="error" role="alert">{{ error() }}</p>
          }

          <button class="btn btn--block entrar" type="submit" [disabled]="cargando()">
            {{ cargando() ? 'Validando…' : 'Entrar' }}
          </button>
        </form>
      </section>
    </main>
  `,
  styles: [
    `
      .login-page {
        min-height: 100vh;
        display: grid;
        place-items: center;
        padding: 24px;
        background: var(--bg);
      }
      .login-card {
        width: min(400px, 100%);
        background: var(--surface);
        border: 1px solid var(--border);
        border-radius: var(--radius);
        padding: 32px 24px;
        box-shadow: var(--shadow-lg);
      }
      .institucion {
        margin: 0 0 8px;
        font-size: 14px;
        color: var(--text-muted);
        text-align: center;
      }
      h1 {
        text-align: center;
        margin-bottom: 24px;
      }
      form {
        display: grid;
        gap: 4px;
      }
      .error {
        margin: 0 0 8px;
        color: var(--danger);
        font-size: 14px;
      }
      .entrar {
        height: 48px;
        font-size: 16px;
        font-weight: 700;
        margin-top: 8px;
      }
      mat-form-field { width: 100%; }
    `,
  ],
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly notifications = inject(NotificationService);

  readonly cargando = signal(false);
  readonly mostrarContrasena = signal(false);
  readonly error = signal('');

  readonly form = this.fb.nonNullable.group({
    clave: ['', [Validators.required, Validators.pattern(/^[A-Za-z0-9._-]{3,30}$/)]],
    contrasena: ['', [Validators.required, Validators.minLength(8)]],
  });

  alternarContrasena(): void {
    this.mostrarContrasena.update((valor) => !valor);
  }

  ingresar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.error.set('');
    this.cargando.set(true);
    const { clave, contrasena } = this.form.getRawValue();
    this.auth.login(clave, contrasena).subscribe({
      next: (sesion) => {
        this.cargando.set(false);
        this.auth.applySession(sesion);
        this.notifications.success(`Bienvenido, ${sesion.usuario.nombre}.`);
        const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
        void this.router.navigateByUrl(returnUrl && returnUrl !== '/login' ? returnUrl : this.auth.redirectPath);
      },
      error: (error: Error) => {
        this.cargando.set(false);
        this.error.set(error.message || 'Clave o contraseña incorrectas');
      },
    });
  }
}
