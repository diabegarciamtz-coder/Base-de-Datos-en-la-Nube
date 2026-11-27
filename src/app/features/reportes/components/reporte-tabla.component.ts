import { DecimalPipe } from '@angular/common';
import { Component, input, output } from '@angular/core';
import { PromedioMateria } from '../../../core/models/domain.models';

@Component({
  selector: 'app-reporte-tabla',
  imports: [DecimalPipe],
  template: `
    <section class="rt" aria-label="Promedio general por materia">
      <h2 class="rt__titulo">Promedio general por materia</h2>
      @if (filas().length === 0) {
        <p class="empty-state">No hay resultados para los filtros seleccionados.</p>
      } @else {
        <div class="rt__scroll">
          <table class="data-table">
            <caption class="rt__sr">Promedio general por materia</caption>
            <thead>
              <tr>
                <th scope="col">Profesor</th>
                <th scope="col">Materia</th>
                <th scope="col">Grupo</th>
                <th scope="col">Encuestas</th>
                <th scope="col">Promedio</th>
              </tr>
            </thead>
            <tbody>
              @for (fila of filas(); track fila.sesionId) {
                <tr
                  class="rt__fila"
                  tabindex="0"
                  [attr.aria-label]="'Ver detalle de ' + fila.materia + ', grupo ' + fila.grupo"
                  (click)="elegir(fila)"
                  (keydown.enter)="elegir(fila)"
                  (keydown.space)="$event.preventDefault(); elegir(fila)"
                >
                  <td>{{ fila.profesor }}</td>
                  <td>{{ fila.materia }}</td>
                  <td>{{ fila.grupo }}</td>
                  <td>{{ fila.encuestas }}</td>
                  <td>
                    @if (suficiente(fila)) {
                      {{ fila.promedio | number: '1.1-1' }}
                    } @else {
                      <span class="rt__insuficiente">Aún no hay suficientes respuestas para mostrar resultados</span>
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </section>
  `,
  styles: [
    `
      :host { display: block; }
      .rt__titulo { padding: 1rem 1rem 0; font-size: 18px; }
      .rt__scroll { overflow-x: auto; }
      .rt__fila { cursor: pointer; }
      .rt__fila:hover, .rt__fila:focus-visible { background: var(--primary-soft); }
      .rt__insuficiente { color: var(--warning); font-size: 13px; }
      .rt__sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; }
      @media print {
        .rt__titulo { padding: 0.2rem 0.4rem; font-size: 12px; }
        .rt__scroll { overflow: visible; }
        .data-table { font-size: 9px; }
        .data-table th, .data-table td { padding: 0.2rem 0.35rem; }
        .rt__insuficiente { font-size: 8px; }
      }
    `,
  ],
})
export class ReporteTablaComponent {
  readonly filas = input<PromedioMateria[]>([]);
  readonly minimo = input<number>(5);
  readonly seleccionar = output<PromedioMateria>();

  suficiente(fila: PromedioMateria): boolean {
    return fila.encuestas >= this.minimo();
  }

  elegir(fila: PromedioMateria): void {
    this.seleccionar.emit(fila);
  }
}
