import { DecimalPipe } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { PromedioPregunta } from '../../../core/models/domain.models';

interface FilaGrafica {
  codigo: string;
  promedio: number | null;
  bajo: boolean;
  altura: number;
}

@Component({
  selector: 'app-bar-chart',
  imports: [DecimalPipe],
  template: `
    <figure class="bc" aria-label="Gráfica de barras con el promedio por pregunta">
      <figcaption class="bc__titulo">
        Promedios por pregunta · escala del 5 al 10 · umbral de alerta {{ umbral() | number: '1.1-1' }}
      </figcaption>

      <div class="bc__cuerpo">
        <div class="bc__eje" aria-hidden="true">
          @for (valor of escala; track valor) {
            <span class="bc__marca" [style.bottom.%]="posicion(valor)">{{ valor }}</span>
          }
        </div>
        <div class="bc__area">
          <div class="bc__rejilla" aria-hidden="true">
            @for (valor of escala; track valor) {
              <span class="bc__linea" [style.bottom.%]="posicion(valor)"></span>
            }
          </div>
          <div class="bc__barras">
            @for (fila of filas(); track fila.codigo) {
              <div class="bc__columna">
                @if (fila.promedio !== null) {
                  <span
                    class="bc__valor"
                    [class.bc__valor--baja]="fila.bajo"
                    [style.bottom.%]="fila.altura"
                  >
                    {{ fila.promedio | number: '1.1-1' }}@if (fila.bajo) {<span aria-hidden="true"> ▼</span>}
                  </span>
                  <span
                    class="bc__barra"
                    [class.bc__barra--baja]="fila.bajo"
                    [style.height.%]="fila.altura"
                    role="img"
                    [attr.aria-label]="etiqueta(fila)"
                  >
                    @if (fila.bajo) {
                      <span class="bc__textura" aria-hidden="true"></span>
                    }
                  </span>
                } @else {
                  <span class="bc__vacio">—</span>
                }
              </div>
            }
          </div>
        </div>
      </div>

      <div class="bc__etiquetas" aria-hidden="true">
        @for (fila of filas(); track fila.codigo) {
          <span>{{ fila.codigo }}</span>
        }
      </div>

      <p class="bc__leyenda">
        El valor numérico aparece sobre cada barra. El símbolo ▼ y la textura señalan las preguntas
        por debajo del umbral, sin depender solo del color.
      </p>

      <table class="bc__tabla">
        <caption>Tabla alternativa: promedios por pregunta</caption>
        <thead>
          <tr>
            <th scope="col">Pregunta</th>
            <th scope="col">Promedio</th>
            <th scope="col">Situación</th>
          </tr>
        </thead>
        <tbody>
          @for (fila of filas(); track fila.codigo) {
            <tr>
              <th scope="row">{{ fila.codigo }}</th>
              <td>{{ fila.promedio === null ? 'Sin datos' : (fila.promedio | number: '1.1-1') }}</td>
              <td>
                {{ fila.promedio === null ? 'Sin datos' : fila.bajo ? 'Bajo el umbral' : 'En el umbral o arriba' }}
              </td>
            </tr>
          }
        </tbody>
      </table>
    </figure>
  `,
  styles: [
    `
      :host { display: block; }
      .bc { margin: 0; }
      .bc__titulo { margin-bottom: 0.6rem; color: var(--text-muted); font-size: 13px; font-weight: 600; }
      .bc__cuerpo { display: flex; gap: 0.4rem; height: 12rem; }
      .bc__eje { position: relative; width: 1.6rem; flex: none; height: 10.5rem; }
      .bc__marca { position: absolute; right: 0; transform: translateY(50%); color: var(--text-muted); font-size: 11px; }
      .bc__area { position: relative; flex: 1; min-width: 0; height: 10.5rem; padding-top: 1.1rem; }
      .bc__rejilla { position: absolute; inset: 1.1rem 0 0 0; }
      .bc__linea { position: absolute; left: 0; right: 0; border-top: 1px dashed var(--border); }
      .bc__barras { position: absolute; inset: 1.1rem 0 0 0; display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 0.3rem; }
      .bc__columna { position: relative; height: 100%; }
      .bc__barra { position: absolute; bottom: 0; left: 50%; width: min(70%, 1.6rem); min-height: 2px; transform: translateX(-50%); border-radius: 3px 3px 0 0; background: var(--primary); overflow: hidden; }
      .bc__barra--baja { background: var(--danger); border: 1px dashed #7f1d1d; }
      .bc__textura { position: absolute; inset: 0; border-top: 4px dotted #ffffff; }
      .bc__valor { position: absolute; left: 50%; transform: translateX(-50%); margin-bottom: 3px; color: var(--text); font-size: 11px; font-weight: 700; white-space: nowrap; }
      .bc__valor--baja { color: var(--danger); }
      .bc__vacio { position: absolute; bottom: 0; left: 50%; transform: translateX(-50%); color: var(--text-muted); font-size: 12px; }
      .bc__etiquetas { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 0.3rem; margin-top: 0.35rem; color: var(--text-muted); font-size: 11px; text-align: center; }
      .bc__leyenda { margin: 0.6rem 0; color: var(--text-muted); font-size: 12px; }
      .bc__tabla { width: 100%; margin-top: 0.5rem; border-collapse: collapse; font-size: 12px; }
      .bc__tabla caption { padding-bottom: 0.3rem; color: var(--text-muted); font-size: 12px; text-align: left; }
      .bc__tabla th, .bc__tabla td { border: 1px solid var(--border); padding: 0.3rem 0.4rem; text-align: left; }
      .bc__tabla thead th { background: var(--primary-soft); }
      @media print {
        .bc__cuerpo { height: 7rem; }
        .bc__eje, .bc__area, .bc__rejilla, .bc__barras { height: 6rem; }
        .bc__area, .bc__rejilla, .bc__barras { inset: 0; padding-top: 0; }
        .bc__linea, .bc__barra { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
        .bc__marca, .bc__valor, .bc__etiquetas { font-size: 8px; }
        .bc__leyenda, .bc__tabla { font-size: 8px; }
        .bc__tabla th, .bc__tabla td { padding: 0.1rem 0.2rem; }
      }
    `,
  ],
})
export class BarChartComponent {
  readonly preguntas = input<PromedioPregunta[]>([]);
  readonly umbral = input<number>(0);

  readonly escala = [10, 9, 8, 7, 6, 5];

  readonly filas = computed<FilaGrafica[]>(() => {
    const valores = new Map(this.preguntas().map((pregunta) => [pregunta.codigo, pregunta.promedio]));
    return Array.from({ length: 12 }, (_, indice) => {
      const codigo = `P${indice + 1}`;
      const valor = valores.get(codigo);
      const valido = valor !== undefined && Number.isFinite(valor);
      return {
        codigo,
        promedio: valido ? valor : null,
        bajo: valido ? valor < this.umbral() : false,
        altura: valido ? this.posicion(valor) : 0,
      };
    });
  });

  posicion(valor: number): number {
    return Math.min(100, Math.max(0, ((valor - 5) / 5) * 100));
  }

  etiqueta(fila: FilaGrafica): string {
    const estado = fila.bajo ? 'bajo el umbral' : 'en el umbral o arriba';
    return `Pregunta ${fila.codigo}: promedio ${fila.promedio ?? 0}, ${estado}`;
  }
}
