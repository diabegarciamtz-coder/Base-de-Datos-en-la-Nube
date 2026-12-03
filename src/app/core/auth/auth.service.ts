import { computed, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AdminPerfil } from '../models/domain.models';
import { ApiService, mensajeError } from '../services/api.service';
import { ADMIN_TOKEN_KEY } from './token';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(ApiService);
  private readonly _usuario = signal<AdminPerfil | null>(null);
  private readonly _cargando = signal(true);
  private inicializacion: Promise<void> | null = null;

  readonly usuario = this._usuario.asReadonly();
  readonly user = this.usuario;
  readonly cargando = this._cargando.asReadonly();
  readonly isAuthenticated = computed(() => this._usuario() !== null);
  readonly redirectPath = '/app/resultados';

  init(): Promise<void> {
    this.inicializacion ??= this.restaurar();
    return this.inicializacion;
  }

  async listo(): Promise<void> {
    await this.init();
  }

  async login(email: string, password: string): Promise<AdminPerfil> {
    try {
      const r = await firstValueFrom(
        this.api.post<{ token: string; usuario: AdminPerfil }>('/auth/login', {
          email,
          password,
        }),
      );
      localStorage.setItem(ADMIN_TOKEN_KEY, r.token);
      this._usuario.set(r.usuario);
      return r.usuario;
    } catch (e) {
      throw new Error(mensajeError(e, 'Correo o contraseña incorrectos.'), { cause: e });
    }
  }

  async logout(): Promise<void> {
    localStorage.removeItem(ADMIN_TOKEN_KEY);
    this._usuario.set(null);
    try {
      await firstValueFrom(this.api.post('/auth/logout', {}));
    } catch {
      // El token local ya se eliminó; un fallo de red no debe bloquear la salida.
    }
  }

  private async restaurar(): Promise<void> {
    this._cargando.set(true);
    try {
      const token = localStorage.getItem(ADMIN_TOKEN_KEY);
      if (!token) {
        this._usuario.set(null);
        return;
      }
      const perfil = await firstValueFrom(this.api.get<AdminPerfil>('/auth/me'));
      this._usuario.set(perfil);
    } catch {
      localStorage.removeItem(ADMIN_TOKEN_KEY);
      this._usuario.set(null);
    } finally {
      this._cargando.set(false);
    }
  }
}
