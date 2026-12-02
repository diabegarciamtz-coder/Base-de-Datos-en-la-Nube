import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { AuthService } from '../../core/auth/auth.service';
import { NotificationService } from '../../core/services/notification.service';

@Component({
  selector: 'app-login',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
  ],
  template: `
    <main class="login-page" id="contenido-principal">
      <section class="login-card" aria-labelledby="login-titulo">
        <p class="institucion">Universidad del Norte de Guanajuato</p>
        <h1 id="login-titulo">Acceso administrador</h1>
        <p class="ayuda">
          Solo el administrador tiene cuenta. Los profesores no entran al sistema y los alumnos
          evalúan de forma anónima.
        </p>

        <form [formGroup]="form" (ngSubmit)="ingresar()" novalidate>
          <mat-form-field appearance="outline">
            <mat-label>Correo electrónico</mat-label>
            <input
              matInput
              id="email"
              type="email"
              formControlName="email"
              autocomplete="username"
              inputmode="email"
            />
            @if (form.controls.email.touched && form.controls.email.invalid) {
              <mat-error>Escribe un correo válido.</mat-error>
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

        <div class="separador" aria-hidden="true"><span>o</span></div>

        <a class="btn btn--ghost btn--block" routerLink="/evaluacion">
          Soy alumno: entrar con la clave de mi grupo
        </a>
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
        width: min(440px, 100%);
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
      h1 { text-align: center; margin-bottom: 8px; }
      .ayuda {
        margin: 0 0 20px;
        font-size: 14px;
        color: var(--text-muted);
        text-align: center;
      }
      form { display: grid; gap: 4px; }
      .error {
        margin: 0 0 8px;
        color: var(--danger);
        font-size: 14px;
      }
      .entrar { height: 48px; font-size: 16px; font-weight: 700; margin-top: 8px; }
      mat-form-field { width: 100%; }
      .separador {
        display: flex;
        align-items: center;
        gap: 12px;
        margin: 24px 0 16px;
        color: var(--text-muted);
        font-size: 13px;
      }
      .separador::before,
      .separador::after {
        content: '';
        flex: 1;
        height: 1px;
        background: var(--border);
      }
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
    email: ['', [Validators.required, Validators.email]],
    contrasena: ['', [Validators.required]],
  });

  alternarContrasena(): void {
    this.mostrarContrasena.update((valor) => !valor);
  }

  async ingresar(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.error.set('');
    this.cargando.set(true);
    const { email, contrasena } = this.form.getRawValue();
    try {
      const perfil = await this.auth.login(email, contrasena);
      this.notifications.success(`Bienvenido, ${perfil.nombre}.`);
      const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
      const destino =
        returnUrl && returnUrl.startsWith('/app') ? returnUrl : this.auth.redirectPath;
      await this.router.navigateByUrl(destino);
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'No fue posible iniciar sesión.');
    } finally {
      this.cargando.set(false);
    }
  }
}
