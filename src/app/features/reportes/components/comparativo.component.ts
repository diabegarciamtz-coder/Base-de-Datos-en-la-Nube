import { DecimalPipe } from '@angular/common';
import { Component, input } from '@angular/core';
import { ComparativoPunto } from '../../../core/models/domain.models';

@Component({
  selector: 'app-comparativo',
  imports: [DecimalPipe],
  template: `
    <section class="cmp card" aria-labelledby="cmp-titulo">
      <h2 id="cmp-titulo">Comparativo de promedios generales</h2>
      <p class="cmp__nota">Solo promedios generales entre sesiones y periodos.</p>
      @if (puntos().length > 0) {
        <ol class="cmp__lista">
          @for (punto of puntos(); track $index) {
            <li class="cmp__item">
              <span class="cmp__etiqueta">{{ punto.etiqueta }}</span>
              <strong class="cmp__valor">{{ punto.promedio | number: '1.1-1' }}</strong>
            </li>
          }
        </ol>
      } @else {
        <p class="empty-state">No hay comparativos disponibles para los filtros seleccionados.</p>
      }
    </section>
  `,
  styles: [
    `
      :host { display: block; }
      .cmp__nota { margin: 0 0 0.6rem; color: var(--text-muted); font-size: 14px; }
      .cmp__lista { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.4rem; }
      .cmp__item { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.5rem; border-bottom: 1px solid var(--border); padding: 0.4rem 0; }
      .cmp__item:last-child { border-bottom: 0; }
      .cmp__etiqueta { font-size: 14px; }
      .cmp__valor { color: var(--primary); font-size: 16px; }
      @media print {
        .cmp { break-inside: avoid; padding: 0.4rem 0.5rem; }
        .cmp__item { padding: 0.15rem 0; font-size: 10px; }
      }
    `,
  ],
})
export class ComparativoComponent {
  readonly puntos = input<ComparativoPunto[]>([]);
}
