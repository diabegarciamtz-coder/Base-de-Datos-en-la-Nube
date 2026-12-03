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
      <section class="login-shell" aria-labelledby="login-titulo">
        <aside class="login-brand" aria-hidden="true">
          <p class="eyebrow">Universidad del Norte de Guanajuato</p>
          <h1>Evaluación Docente</h1>
          <p class="lead">
            Panel administrativo para gestionar catálogos, cuestionarios, sesiones y
            resultados.
          </p>
          <ul class="benefits">
            <li>Cuestionarios versionados</li>
            <li>Sesiones con ventana de tiempo</li>
            <li>Resultados imprimibles por profesor</li>
          </ul>
          <p class="brand-foot">
            Los alumnos no necesitan cuenta: entran con la clave de su grupo.
          </p>
        </aside>

        <div class="login-card">
          <div class="card-head">
            <span class="badge badge--info">Acceso administrativo</span>
            <h2 id="login-titulo">Inicia sesión</h2>
            <p>Usa la cuenta configurada en el servidor.</p>
          </div>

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
                placeholder="admin@universidad.edu.mx"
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
                class="toggle-pass"
                [attr.aria-label]="
                  mostrarContrasena() ? 'Ocultar contraseña' : 'Mostrar contraseña'
                "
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
              {{ cargando() ? 'Validando…' : 'Entrar al panel' }}
            </button>
          </form>

          <div class="separador" aria-hidden="true"><span>o</span></div>

          <a class="btn btn--ghost btn--block" routerLink="/evaluacion">
            Soy alumno: entrar con la clave de mi grupo
          </a>
        </div>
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
        background:
          radial-gradient(circle at 12% 12%, rgb(31 58 95 / 12%), transparent 32%),
          radial-gradient(circle at 88% 88%, rgb(31 58 95 / 10%), transparent 30%),
          var(--bg);
      }
      .login-shell {
        width: min(1040px, 100%);
        display: grid;
        grid-template-columns: 1.05fr 0.95fr;
        background: var(--surface);
        border: 1px solid var(--border);
        border-radius: 20px;
        overflow: hidden;
        box-shadow: var(--shadow-lg);
      }
      .login-brand {
        position: relative;
        padding: 48px 44px;
        color: #fff;
        background:
          radial-gradient(circle at 85% 12%, rgb(255 255 255 / 16%), transparent 38%),
          linear-gradient(150deg, #1f3a5f 0%, #162a46 55%, #0e1b2e 100%);
        display: flex;
        flex-direction: column;
        justify-content: center;
        gap: 18px;
      }
      .login-brand::after {
        content: '';
        position: absolute;
        inset: auto -40px -60px auto;
        width: 220px;
        height: 220px;
        border: 1px solid rgb(255 255 255 / 14%);
        border-radius: 50%;
      }
      .eyebrow {
        margin: 0;
        font-size: 12px;
        letter-spacing: 0.14em;
        text-transform: uppercase;
        color: #b9cbe0;
      }
      .login-brand h1 {
        margin: 0;
        font-size: clamp(30px, 4vw, 42px);
        line-height: 1.08;
        color: #fff;
      }
      .lead {
        margin: 0;
        max-width: 34ch;
        font-size: 16px;
        line-height: 1.6;
        color: #d8e4f0;
      }
      .benefits {
        margin: 8px 0 0;
        padding: 0;
        list-style: none;
        display: grid;
        gap: 10px;
        font-size: 14px;
        color: #e8f0f8;
      }
      .benefits li {
        display: flex;
        align-items: center;
        gap: 10px;
      }
      .benefits li::before {
        content: '';
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: #7fb2e5;
        flex: 0 0 8px;
      }
      .brand-foot {
        margin: 18px 0 0;
        font-size: 13px;
        color: #a9bfd6;
        max-width: 34ch;
      }
      .login-card {
        padding: 44px 40px;
        display: flex;
        flex-direction: column;
        justify-content: center;
        gap: 8px;
      }
      .card-head {
        margin-bottom: 18px;
      }
      .card-head h2 {
        margin: 10px 0 6px;
        font-size: 28px;
      }
      .card-head p {
        margin: 0;
        color: var(--text-muted);
        font-size: 14px;
      }
      form {
        display: grid;
        gap: 2px;
      }
      mat-form-field {
        width: 100%;
      }
      .toggle-pass {
        font-size: 12px;
        letter-spacing: 0.04em;
        text-transform: uppercase;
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
      .separador {
        display: flex;
        align-items: center;
        gap: 12px;
        margin: 22px 0 14px;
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
      @media (max-width: 860px) {
        .login-shell {
          grid-template-columns: 1fr;
        }
        .login-brand {
          padding: 32px 28px;
        }
        .benefits {
          display: none;
        }
        .brand-foot {
          margin-top: 4px;
        }
        .login-card {
          padding: 32px 28px 36px;
        }
      }
      @media (max-width: 480px) {
        .login-page {
          padding: 12px;
        }
        .login-brand,
        .login-card {
          padding: 26px 20px;
        }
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
