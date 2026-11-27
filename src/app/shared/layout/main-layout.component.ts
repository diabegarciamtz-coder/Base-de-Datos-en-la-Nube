import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { Role } from '../../core/models/domain.models';
import { NotificationService } from '../../core/services/notification.service';

interface MenuItem {
  label: string;
  path: string;
}

const MENU: MenuItem[] = [
  { label: 'Catálogos', path: '/app/catalogos' },
  { label: 'Cuestionarios', path: '/app/cuestionarios' },
  { label: 'Sesiones', path: '/app/sesiones' },
  { label: 'Resultados', path: '/app/resultados' },
  { label: 'Cambiar contraseña', path: '/app/cambiar-contrasena' },
];

@Component({
  selector: 'app-main-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, MatButtonModule],
  template: `
    <a class="skip-link" href="#contenido-principal">Ir al contenido principal</a>
    <div class="app-shell">
      @if (esAdmin()) {
        <aside class="sidebar" [class.sidebar--open]="menuOpen()" aria-label="Menú principal">
          <div class="brand">
            <strong>Evaluación Docente</strong>
            <small>Universidad del Norte de Guanajuato</small>
          </div>
          <nav class="sidebar__nav">
            @for (item of menuItems(); track item.path) {
              <a
                [routerLink]="item.path"
                routerLinkActive="nav-link--active"
                (click)="menuOpen.set(false)"
              >
                {{ item.label }}
              </a>
            }
          </nav>
        </aside>
        @if (menuOpen()) {
          <button
            type="button"
            class="sidebar-backdrop"
            aria-label="Cerrar menú"
            (click)="menuOpen.set(false)"
          ></button>
        }
      }

      <div class="app-body">
        <header class="app-header">
          @if (esAdmin()) {
            <button type="button" class="menu-toggle" (click)="menuOpen.set(!menuOpen())" aria-label="Abrir menú">
              Menú
            </button>
          }
          <div class="app-header__title">
            <strong>Universidad del Norte de Guanajuato</strong>
            <small>{{ titulo() }}</small>
          </div>
          <div class="app-header__actions">
            <span class="badge badge--info">{{ roleLabel() }}</span>
            <span class="usuario">{{ user()?.nombre }}</span>
            <button mat-button type="button" (click)="cerrarSesion()">Cerrar sesión</button>
          </div>
        </header>

        <main id="contenido-principal" class="app-content" tabindex="-1">
          <router-outlet />
        </main>
      </div>
    </div>
  `,
  styles: [
    `
      .app-shell { min-height: 100vh; display: flex; }
      .sidebar {
        width: var(--sidebar-width);
        flex: 0 0 var(--sidebar-width);
        background: var(--primary);
        color: white;
        display: flex;
        flex-direction: column;
        padding: 24px 16px;
        position: sticky;
        top: 0;
        height: 100vh;
        z-index: 1000;
      }
      .brand { padding: 0 8px 20px; border-bottom: 1px solid rgb(255 255 255 / 24%); }
      .brand strong { display: block; font-size: 18px; }
      .brand small { display: block; font-size: 13px; color: #dbe6f2; }
      .sidebar__nav { display: grid; gap: 4px; margin-top: 20px; }
      .sidebar__nav a {
        display: flex; align-items: center;
        padding: 12px; border-radius: var(--radius-sm);
        color: white; text-decoration: none; font-size: 15px; min-height: 44px;
      }
      .sidebar__nav a:hover, .nav-link--active { background: rgb(255 255 255 / 18%); }
      .app-body { min-width: 0; flex: 1; display: flex; flex-direction: column; }
      .app-header {
        min-height: 72px;
        background: var(--surface);
        border-bottom: 1px solid var(--border);
        display: flex;
        align-items: center;
        gap: 16px;
        padding: 12px 48px;
      }
      .app-header__title strong { display: block; font-size: 14px; }
      .app-header__title small { display: block; font-size: 15px; color: var(--text-muted); }
      .app-header__actions { margin-left: auto; display: flex; align-items: center; gap: 12px; }
      .usuario { font-size: 14px; color: var(--text-muted); }
      .app-content { width: 100%; max-width: 1280px; margin: 0 auto; padding: 28px 48px 48px; }
      .menu-toggle { display: none; min-height: 44px; }
      .sidebar-backdrop { display: none; }
      @media (max-width: 900px) {
        .sidebar { position: fixed; left: 0; transform: translateX(-100%); }
        .sidebar--open { transform: translateX(0); }
        .sidebar-backdrop { display: block; position: fixed; inset: 0; z-index: 900; background: rgb(27 36 48 / 45%); border: 0; }
        .menu-toggle { display: inline-flex; align-items: center; justify-content: center; }
      }
      @media (max-width: 600px) {
        .app-header { padding: 12px 24px; }
        .app-content { padding: 24px; }
        .app-header__actions .badge, .usuario { display: none; }
      }
    `,
  ],
})
export class MainLayoutComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationService);

  readonly menuOpen = signal(false);
  readonly user = this.auth.user;
  readonly esAdmin = computed(() => this.user()?.rol === 'ADMIN');
  readonly menuItems = computed(() => (this.esAdmin() ? MENU : []));
  readonly titulo = computed(() => (this.esAdmin() ? 'Sistema de Evaluación Docente' : 'Mis resultados'));

  roleLabel(): string {
    const labels: Record<Role, string> = {
      ADMIN: 'Administrador',
      ALUMNO: 'Alumno',
      PROFESOR: 'Profesor',
    };
    return labels[this.user()?.rol ?? 'ADMIN'];
  }

  cerrarSesion(): void {
    const esAlumno = this.auth.hasRole('ALUMNO');
    this.auth.logout();
    this.notifications.info(
      esAlumno
        ? 'Sesión cerrada. Tus avances se conservan en este dispositivo.'
        : 'Sesión cerrada correctamente.',
    );
    void this.router.navigate(['/login']);
  }
}
