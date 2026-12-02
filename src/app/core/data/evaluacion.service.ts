import { inject, Injectable } from '@angular/core';
import {
  ComentarioEntrada,
  EntradaSesion,
  EstadoParticipacion,
  RespuestaEntrada,
  ResultadoEnvio,
} from '../models/domain.models';
import { mensajeError, SupabaseService } from '../services/supabase.service';

const CLAVE_DISPOSITIVO = 'eval-docente-dispositivo';
const CLAVE_TOKEN = 'eval-docente-token';

export interface BorradorLocal {
  respuestas: Record<string, number>;
  comentarios: Record<string, string>;
  guardadoEn: string;
}

/**
 * Flujo anónimo del alumno.
 *
 * No hay cuentas de alumno. El navegador guarda un identificador aleatorio
 * (huella) que el servidor convierte en md5 para evitar envíos duplicados
 * desde el mismo dispositivo. El token de participación permite recargar la
 * página sin perder el avance.
 */
@Injectable({ providedIn: 'root' })
export class EvaluacionService {
  private readonly supabase = inject(SupabaseService);
  private readonly cliente = this.supabase.client;

  dispositivo(): string {
    let valor = localStorage.getItem(CLAVE_DISPOSITIVO);
    if (!valor) {
      valor = this.uuid();
      localStorage.setItem(CLAVE_DISPOSITIVO, valor);
    }
    return valor;
  }

  leerToken(): string | null {
    return sessionStorage.getItem(CLAVE_TOKEN);
  }

  guardarToken(token: string): void {
    sessionStorage.setItem(CLAVE_TOKEN, token);
  }

  limpiarToken(): void {
    sessionStorage.removeItem(CLAVE_TOKEN);
  }

  async entrar(clave: string): Promise<EntradaSesion> {
    const { data, error } = await this.cliente.rpc('fn_entrar_sesion', {
      p_clave: clave.trim().toUpperCase(),
      p_huella: this.dispositivo(),
    });
    if (error) {
      throw new Error(mensajeError(error));
    }
    return data as EntradaSesion;
  }

  async estado(token: string): Promise<EstadoParticipacion> {
    const { data, error } = await this.cliente.rpc('fn_participacion', {
      p_token: token,
    });
    if (error) {
      throw new Error(mensajeError(error));
    }
    return data as EstadoParticipacion;
  }

  async enviar(
    token: string,
    respuestas: RespuestaEntrada[],
    comentarios: ComentarioEntrada[],
  ): Promise<ResultadoEnvio> {
    // Validación: cada puntuación debe ser entero entre 0 y 10.
    // El backend (fn_enviar_encuesta) también valida esto, pero lo hacemos aquí
    // para dar retroalimentación inmediata al usuario sin necesidad de reenviar.
    for (const resp of respuestas) {
      if (resp.puntuacion == null || resp.puntuacion < 0 || resp.puntuacion > 10) {
        return {
          ok: false,
          codigo: 'PUNTUACION_INVALIDA',
          mensaje: 'Cada calificación debe ser un entero entre 0 y 10.',
        };
      }
    }

    // Validación rápida: no se permite enviar si todas las respuestas no tienen
    // un valorSeleccionado (el select tiene opción vacía "Selecciona"). Si todas
    // tienen valor (0-10), procedemos; si alguna está vacía, el backend rechazará.
    const todasLlenas = respuestas.every((r) => r.puntuacion != null);
    if (!todasLlenas) {
      return {
        ok: false,
        codigo: 'CAMPOS_FALTANTES',
        mensaje: 'Por favor, selecciona una calificación para cada pregunta antes de enviar.',
      };
    }

    // --- Envio al backend ---
    const { data, error } = await this.cliente.rpc('fn_enviar_encuesta', {
      p_token: token,
      p_respuestas: respuestas,
      p_comentarios: comentarios,
    });
    if (error) {
      throw new Error(mensajeError(error));
    }
    return data as ResultadoEnvio;
  }

  // -------------------------------------------------------------------
  // Borrador local por token de participación
  // -------------------------------------------------------------------
  leerBorrador(token: string): BorradorLocal | null {
    try {
      const crudo = localStorage.getItem(this.claveBorrador(token));
      if (!crudo) {
        return null;
      }
      const valor = JSON.parse(crudo) as Partial<BorradorLocal>;
      return {
        respuestas: valor.respuestas ?? {},
        comentarios: valor.comentarios ?? {},
        guardadoEn: valor.guardadoEn ?? '',
      };
    } catch {
      return null;
    }
  }

  guardarBorrador(
    token: string,
    respuestas: Record<string, number>,
    comentarios: Record<string, string>,
  ): void {
    const borrador: BorradorLocal = {
      respuestas,
      comentarios,
      guardadoEn: new Date().toISOString(),
    };
    localStorage.setItem(this.claveBorrador(token), JSON.stringify(borrador));
  }

  limpiarBorrador(token: string): void {
    localStorage.removeItem(this.claveBorrador(token));
  }

  private claveBorrador(token: string): string {
    return `eval-docente-borrador-${token}`;
  }

  private uuid(): string {
    if (typeof globalThis.crypto?.randomUUID === 'function') {
      return globalThis.crypto.randomUUID();
    }
    const bytes = new Uint8Array(16);
    globalThis.crypto.getRandomValues(bytes);
    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  }
}
