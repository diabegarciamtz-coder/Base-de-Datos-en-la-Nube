import { computed, inject, Injectable, signal } from '@angular/core';
import { AdminPerfil } from '../models/domain.models';
import { mensajeError, SupabaseService } from '../services/supabase.service';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly supabase = inject(SupabaseService);
  private readonly _usuario = signal<AdminPerfil | null>(null);
  private readonly _cargando = signal(true);
  private inicializacion: Promise<void> | null = null;

  readonly usuario = this._usuario.asReadonly();
  readonly user = this.usuario;
  readonly cargando = this._cargando.asReadonly();
  readonly isAuthenticated = computed(() => this._usuario() !== null);
  readonly redirectPath = '/app/resultados';

  /** Restaura la sesión guardada y verifica el perfil de administrador. */
  init(): Promise<void> {
    this.inicializacion ??= this.restaurar();
    return this.inicializacion;
  }

  /** Espera a que termine la restauración inicial de sesión. */
  async listo(): Promise<void> {
    await this.init();
  }

  async login(email: string, password: string): Promise<AdminPerfil> {
    const { data, error } = await this.supabase.client.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (error) {
      throw new Error(mensajeError(error, 'Correo o contraseña incorrectos.'));
    }
    if (!data.user) {
      throw new Error('No fue posible iniciar sesión.');
    }

    const perfil = await this.perfil(data.user.id);
    if (!perfil) {
      await this.supabase.client.auth.signOut();
      throw new Error('Esta cuenta no tiene perfil de administrador activo.');
    }
    this._usuario.set(perfil);
    return perfil;
  }

  async logout(): Promise<void> {
    await this.supabase.client.auth.signOut();
    this._usuario.set(null);
  }

  private async restaurar(): Promise<void> {
    this._cargando.set(true);
    try {
      const { data } = await this.supabase.client.auth.getSession();
      const user = data.session?.user;
      if (!user) {
        this._usuario.set(null);
        return;
      }
      const perfil = await this.perfil(user.id);
      if (!perfil) {
        await this.supabase.client.auth.signOut();
        this._usuario.set(null);
        return;
      }
      this._usuario.set(perfil);
    } finally {
      this._cargando.set(false);
    }
  }

  private async perfil(id: string): Promise<AdminPerfil | null> {
    const { data, error } = await this.supabase.client
      .from('admin_perfil')
      .select('id, nombre, activo')
      .eq('id', id)
      .eq('activo', true)
      .maybeSingle<AdminPerfil>();

    if (error) {
      return null;
    }
    return data;
  }
}
