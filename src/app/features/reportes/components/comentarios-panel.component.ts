import { Component, input } from '@angular/core';
import { ComentarioAnonimo } from '../../../core/models/domain.models';

@Component({
  selector: 'app-comentarios-panel',
  template: `
    <section class="cp" aria-label="Comentarios de los alumnos">
      <h3 class="cp__titulo">Comentarios de los alumnos</h3>
      @if (comentarios().length > 0) {
        <ul class="cp__lista">
          @for (comentario of comentarios(); track $index) {
            <li class="cp__item">
              <p class="cp__texto">{{ comentario.texto }}</p>
            </li>
          }
        </ul>
      } @else {
        <p class="cp__vacio">No hay comentarios anónimos disponibles.</p>
      }
    </section>
  `,
  styles: [
    `
      :host { display: block; }
      .cp__titulo { margin: 0 0 0.6rem; font-size: 15px; font-weight: 600; }
      .cp__lista { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.5rem; }
      .cp__item { border: 1px solid var(--border); border-radius: var(--radius-sm); background: var(--surface-alt); padding: 0.6rem 0.75rem; }
      .cp__texto { margin: 0; font-size: 14px; white-space: pre-wrap; }
      .cp__vacio { margin: 0; color: var(--text-muted); font-size: 14px; }
      @media print {
        .cp__item { padding: 0.2rem 0.35rem; break-inside: avoid; }
        .cp__texto { font-size: 10px; }
      }
    `,
  ],
})
export class ComentariosPanelComponent {
  readonly comentarios = input<ComentarioAnonimo[]>([]);
}
