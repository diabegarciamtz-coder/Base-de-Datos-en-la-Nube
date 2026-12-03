import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';

export const API_URL = 'http://localhost:3000/api';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);

  get<T>(path: string) { return this.http.get<T>(`${API_URL}${path}`); }
  post<T>(path: string, body: unknown) { return this.http.post<T>(`${API_URL}${path}`, body); }
  put<T>(path: string, body: unknown) { return this.http.put<T>(`${API_URL}${path}`, body); }
  patch<T>(path: string, body: unknown) { return this.http.patch<T>(`${API_URL}${path}`, body); }
  delete<T>(path: string) { return this.http.delete<T>(`${API_URL}${path}`); }
}

export function mensajeError(error: unknown, porDefecto = 'No fue posible completar la operación.'): string {
  if (typeof error === 'object' && error !== null) {
    const e = error as { error?: { message?: string }; message?: string };
    if (typeof e.error?.message === 'string' && e.error.message) return e.error.message;
    if (typeof e.message === 'string' && e.message) return e.message;
  }
  if (error instanceof Error) return error.message;
  return porDefecto;
}
