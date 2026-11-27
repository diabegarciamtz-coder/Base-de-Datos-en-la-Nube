import { Injectable } from '@angular/core';
import { BorradorApi } from '../api/api.tokens';
import { BorradorEncuesta } from '../models/domain.models';

@Injectable({ providedIn: 'root' })
export class LocalStorageBorradorApi implements BorradorApi {
  private readonly prefijo = 'evaldoc-borrador-';

  clave(grupoId: number, sesionIds: number[]): string {
    const ordenadas = [...sesionIds].sort((a, b) => a - b);
    return `${this.prefijo}${this.hash(`${grupoId}:${ordenadas.join(',')}`)}`;
  }

  leer(clave: string): BorradorEncuesta | null {
    try {
      const contenido = localStorage.getItem(clave);
      if (!contenido) {
        return null;
      }
      const valor: unknown = JSON.parse(contenido);
      return this.esBorrador(valor) ? valor : null;
    } catch {
      return null;
    }
  }

  guardar(clave: string, borrador: BorradorEncuesta): void {
    try {
      localStorage.setItem(clave, JSON.stringify(borrador));
    } catch {
      return;
    }
  }

  limpiar(clave: string): void {
    try {
      localStorage.removeItem(clave);
    } catch {
      return;
    }
  }

  private hash(valor: string): string {
    let resultado = 2166136261;
    for (let indice = 0; indice < valor.length; indice += 1) {
      resultado ^= valor.charCodeAt(indice);
      resultado = Math.imul(resultado, 16777619);
    }
    return (resultado >>> 0).toString(16).padStart(8, '0');
  }

  private esBorrador(valor: unknown): valor is BorradorEncuesta {
    if (!valor || typeof valor !== 'object') {
      return false;
    }
    const candidato = valor as Partial<BorradorEncuesta>;
    return (
      Array.isArray(candidato.calificaciones) &&
      Array.isArray(candidato.comentarios) &&
      typeof candidato.guardadoEn === 'string'
    );
  }
}
