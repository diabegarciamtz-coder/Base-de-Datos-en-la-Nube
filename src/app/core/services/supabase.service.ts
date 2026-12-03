/** @deprecated Supabase retirado. Usar ApiService. Se mantiene solo por compatibilidad. */
export function mensajeError(error: unknown, porDefecto = 'No fue posible completar la operación.'): string {
  if (typeof error === 'object' && error !== null) {
    const e = error as { error?: { message?: string }; message?: string };
    if (typeof e.error?.message === 'string' && e.error.message) return e.error.message;
    if (typeof e.message === 'string' && e.message) return e.message;
  }
  if (error instanceof Error) return error.message;
  return porDefecto;
}
