import { Component, EventEmitter, Input, Output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatPaginatorIntl, MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSortModule, Sort } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';
import { TableColumn } from '../../../core/models/api.models';
import { AccionTabla, FilaCatalogo } from '../catalogos.models';

function paginadorEnEspanol(): MatPaginatorIntl {
  const intl = new MatPaginatorIntl();
  intl.itemsPerPageLabel = 'Registros por página';
  intl.nextPageLabel = 'Página siguiente';
  intl.previousPageLabel = 'Página anterior';
  intl.firstPageLabel = 'Primera página';
  intl.lastPageLabel = 'Última página';
  intl.getRangeLabel = (pagina: number, tamano: number, total: number): string => {
    if (!total || !tamano) {
      return '0 de 0';
    }
    const inicio = pagina * tamano + 1;
    const fin = Math.min((pagina + 1) * tamano, total);
    return `${inicio}–${fin} de ${total}`;
  };
  return intl;
}

@Component({
  selector: 'app-catalogos-table',
  imports: [MatButtonModule, MatPaginatorModule, MatSortModule, MatTableModule],
  providers: [{ provide: MatPaginatorIntl, useFactory: paginadorEnEspanol }],
  template: `
    <div class="contenedor-tabla">
      <table
        mat-table
        matSort
        [dataSource]="rows"
        [matSortActive]="sort"
        [matSortDirection]="direccion"
        (matSortChange)="ordenar($event)"
        [attr.aria-label]="ariaLabel"
      >
        @for (columna of columns; track columna.key) {
          <ng-container [matColumnDef]="columna.key">
            <th
              mat-header-cell
              *matHeaderCellDef
              mat-sort-header
              [style.text-align]="columna.align ?? 'left'"
            >
              {{ columna.header }}
            </th>
            <td mat-cell *matCellDef="let fila" [style.text-align]="columna.align ?? 'left'">
              {{ mostrar(fila, columna.key) }}
            </td>
          </ng-container>
        }
        @if (actions.length) {
          <ng-container matColumnDef="acciones">
            <th mat-header-cell *matHeaderCellDef class="celda-acciones">Acciones</th>
            <td mat-cell *matCellDef="let fila" class="celda-acciones">
              @for (accion of accionesVisibles(fila); track accion.action) {
                <button
                  mat-button
                  type="button"
                  [class.boton-peligro]="accion.danger"
                  (click)="ejecutar(accion.action, fila)"
                >
                  {{ accion.label }}
                </button>
              }
            </td>
          </ng-container>
        }
        <tr mat-header-row *matHeaderRowDef="columnasVisibles"></tr>
        <tr mat-row *matRowDef="let fila; columns: columnasVisibles"></tr>
      </table>
      @if (!rows.length) {
        <p class="vacio">No hay registros para mostrar.</p>
      }
    </div>
    <mat-paginator
      [length]="total"
      [pageIndex]="page - 1"
      [pageSize]="pageSize"
      [hidePageSize]="true"
      (page)="cambiarPagina($event)"
      aria-label="Paginación de resultados"
    />
  `,
  styles: [
    `
      :host { display: block; }
      .contenedor-tabla { overflow-x: auto; border: 1px solid var(--border); border-radius: var(--radius); background: var(--surface); }
      table.mat-mdc-table { width: 100%; min-width: 46rem; }
      th.mat-mdc-header-cell { background: #1f3a5f; color: #ffffff; font-weight: 700; }
      td.mat-mdc-cell { color: var(--text); }
      .celda-acciones { text-align: right; white-space: nowrap; }
      .boton-peligro { color: var(--danger); }
      .vacio { margin: 0; padding: 2.5rem 1rem; text-align: center; color: var(--text-muted); }
      mat-paginator { background: var(--surface); }
    `,
  ],
})
export class CatalogosTableComponent {
  @Input() rows: FilaCatalogo[] = [];
  @Input() page = 1;
  @Input() pageSize = 10;
  @Input() total = 0;
  @Input() sort = '';
  @Input() direccion: 'asc' | 'desc' = 'asc';
  @Input() ariaLabel = 'Resultados';
  @Output() readonly pageChange = new EventEmitter<number>();
  @Output() readonly sortChange = new EventEmitter<string>();
  @Output() readonly rowAction = new EventEmitter<{ action: string; row: FilaCatalogo }>();

  columnasVisibles: string[] = [];

  private columnasInternas: TableColumn[] = [];
  private accionesInternas: AccionTabla[] = [];

  @Input() set columns(valor: TableColumn[]) {
    this.columnasInternas = valor;
    this.actualizarColumnas();
  }

  get columns(): TableColumn[] {
    return this.columnasInternas;
  }

  @Input() set actions(valor: AccionTabla[]) {
    this.accionesInternas = valor;
    this.actualizarColumnas();
  }

  get actions(): AccionTabla[] {
    return this.accionesInternas;
  }

  mostrar(fila: unknown, clave: string): string {
    const valor = (fila as FilaCatalogo | null)?.[clave];
    if (valor === null || valor === undefined || valor === '') {
      return '—';
    }
    if (typeof valor === 'boolean') {
      return valor ? 'Sí' : 'No';
    }
    return String(valor);
  }

  accionesVisibles(fila: unknown): AccionTabla[] {
    const registro = fila as FilaCatalogo;
    return this.actions.filter((accion) => !accion.visible || accion.visible(registro));
  }

  ejecutar(accion: string, fila: FilaCatalogo): void {
    this.rowAction.emit({ action: accion, row: fila });
  }

  ordenar(evento: Sort): void {
    if (evento.direction) {
      this.sortChange.emit(evento.active);
    }
  }

  cambiarPagina(evento: PageEvent): void {
    this.pageChange.emit(evento.pageIndex + 1);
  }

  private actualizarColumnas(): void {
    const claves = this.columnasInternas.map((columna) => columna.key);
    this.columnasVisibles = this.accionesInternas.length ? [...claves, 'acciones'] : claves;
  }
}
