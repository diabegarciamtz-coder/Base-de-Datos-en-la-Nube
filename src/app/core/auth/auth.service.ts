import { inject, Injectable, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { AUTH_API } from '../api/api.tokens';
import { Role, SesionAutenticada, UsuarioAutenticado } from '../models/domain.models';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(AUTH_API);
  private readonly _usuario = signal<UsuarioAutenticado | null>(null);
  private tokenValue: string | null = null;
  private expiraEn = 0;

  readonly usuario = this._usuario.asReadonly();
  readonly user = this.usuario;
  readonly isAuthenticated = signal(false);

  login(clave: string, contrasena: string): Observable<SesionAutenticada> {
    return this.api.login(clave, contrasena);
  }

  applySession(sesion: SesionAutenticada): void {
    this.tokenValue = sesion.token;
    this.expiraEn = new Date(sesion.expiraEn).getTime();
    this._usuario.set(sesion.usuario);
    this.isAuthenticated.set(true);
  }

  logout(): void {
    this.api.logout().subscribe();
    this.limpiarSesion();
  }

  cambiarContrasena(actual: string, nueva: string): Observable<void> {
    return this.api.cambiarContrasena(actual, nueva);
  }

  get token(): string | null {
    if (this.tokenValue && Date.now() > this.expiraEn) {
      this.limpiarSesion();
      return null;
    }
    return this.tokenValue;
  }

  hasRole(...roles: Role[]): boolean {
    const usuario = this._usuario();
    return !!usuario && roles.includes(usuario.rol);
  }

  get redirectPath(): string {
    switch (this._usuario()?.rol) {
      case 'ALUMNO':
        return '/encuesta';
      case 'PROFESOR':
        return '/app/mis-resultados';
      case 'ADMIN':
        return '/app/catalogos';
      default:
        return '/login';
    }
  }

  private limpiarSesion(): void {
    this.tokenValue = null;
    this.expiraEn = 0;
    this._usuario.set(null);
    this.isAuthenticated.set(false);
  }
}
