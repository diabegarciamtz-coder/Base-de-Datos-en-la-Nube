import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { ADMIN_TOKEN_KEY } from '../auth/token';

export const API_URL = 'http://localhost:3000/api';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);

  private headers(): { headers?: HttpHeaders } {
    const token = localStorage.getItem(ADMIN_TOKEN_KEY);
    return token ? { headers: new HttpHeaders({ Authorization: `Bearer ${token}` }) } : {};
  }

  get<T>(path: string) { return this.http.get<T>(`${API_URL}${path}`, this.headers()); }
  post<T>(path: string, body: unknown) { return this.http.post<T>(`${API_URL}${path}`, body, this.headers()); }
  put<T>(path: string, body: unknown) { return this.http.put<T>(`${API_URL}${path}`, body, this.headers()); }
  patch<T>(path: string, body: unknown) { return this.http.patch<T>(`${API_URL}${path}`, body, this.headers()); }
  delete<T>(path: string) { return this.http.delete<T>(`${API_URL}${path}`, this.headers()); }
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
