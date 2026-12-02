import { Injectable } from '@angular/core';
import { SupabaseClient, createClient } from '@supabase/supabase-js';
import { SUPABASE_KEY, SUPABASE_URL } from '../../../environments/supabase.config';

/**
 * Cliente único de Supabase para toda la aplicación.
 *
 * · El panel administrativo usa Supabase Auth (correo + contraseña).
 * · El alumno es anónimo: el cliente usa la clave publicable y solo puede
 *   ejecutar las funciones RPC fn_entrar_sesion, fn_participacion y
 *   fn_enviar_encuesta.
 */
@Injectable({ providedIn: 'root' })
export class SupabaseService {
  readonly client: SupabaseClient = createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
      storageKey: 'eval-docente-admin',
    },
  });
}

interface ErrorConMensaje {
  message?: unknown;
  details?: unknown;
  hint?: unknown;
}

/** Convierte cualquier error (Supabase, red o Error) en un texto legible. */
export function mensajeError(error: unknown, porDefecto = 'No fue posible completar la operación.'): string {
  if (typeof error === 'object' && error !== null) {
    const candidato = error as ErrorConMensaje;
    if (typeof candidato.message === 'string' && candidato.message.trim()) {
      return traducirMensaje(candidato.message);
    }
  }
  if (error instanceof Error && error.message.trim()) {
    return traducirMensaje(error.message);
  }
  return porDefecto;
}

function traducirMensaje(mensaje: string): string {
  const texto = mensaje.toLowerCase();
  if (texto.includes('invalid login credentials')) {
    return 'Correo o contraseña incorrectos.';
  }
  if (texto.includes('email not confirmed')) {
    return 'El correo aún no está confirmado en Supabase.';
  }
  if (texto.includes('duplicate key') && texto.includes('grupo')) {
    return 'Ya existe un grupo con esa clave.';
  }
  if (texto.includes('duplicate key') && texto.includes('imparticion')) {
    return 'Ese profesor ya imparte esa materia en el grupo.';
  }
  if (texto.includes('duplicate key')) {
    return 'El registro ya existe.';
  }
  if (texto.includes('violates foreign key')) {
    return 'El registro tiene datos relacionados y no se puede eliminar. Desactívalo en su lugar.';
  }
  return mensaje;
}
