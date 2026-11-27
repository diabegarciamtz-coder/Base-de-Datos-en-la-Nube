import { Component, Input } from '@angular/core';
import { Pregunta } from '../../core/models/domain.models';

@Component({
  selector: 'app-cuestionario-preview',
  standalone: true,
  imports: [],
  template: `
    <section class="vista-previa" aria-label="Vista previa de preguntas">
      @if (preguntas.length === 0) {
        <p class="vista-previa__vacio">Este cuestionario todavía no tiene preguntas.</p>
      } @else {
        <ol class="vista-previa__lista" aria-label="Leyenda de preguntas">
          @for (pregunta of preguntas; track pregunta.id; let i = $index) {
            <li class="vista-previa__item" [attr.aria-label]="'Pregunta P' + (i + 1)">
              <span class="vista-previa__codigo">P{{ i + 1 }}</span>
              <p class="vista-previa__texto">{{ pregunta.texto }}</p>
            </li>
          }
        </ol>
      }
    </section>
  `,
  styles: [
    `
      .vista-previa {
        font-family: Inter, 'Segoe UI', system-ui, sans-serif;
      }

      .vista-previa__vacio {
        margin: 0;
        padding: 1.5rem;
        text-align: center;
        color: var(--text-muted);
        font-size: 14px;
      }

      .vista-previa__lista {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 0.75rem 1.5rem;
        list-style: none;
        margin: 0;
        padding: 0;
      }

      .vista-previa__item {
        display: flex;
        align-items: flex-start;
        gap: 0.6rem;
        min-width: 0;
        padding: 0.75rem 0.9rem;
        border: 1px solid var(--border);
        border-radius: var(--radius-sm);
        background: #ffffff;
      }

      .vista-previa__codigo {
        flex: 0 0 auto;
        color: #1F3A5F;
        font-size: 14px;
        font-weight: 700;
        line-height: 1.5;
      }

      .vista-previa__texto {
        margin: 0;
        min-width: 0;
        font-size: 14px;
        line-height: 1.5;
        overflow-wrap: anywhere;
      }

      @media (max-width: 640px) {
        .vista-previa__lista { grid-template-columns: 1fr; }
      }

      @media print {
        .vista-previa { box-shadow: none; break-inside: avoid; }
      }
    `,
  ],
})
export class CuestionarioPreviewComponent {
  @Input() preguntas: Pregunta[] = [];
}
