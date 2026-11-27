import { Component, EventEmitter, Input, Output } from '@angular/core';
import { TableColumn } from '../../core/models/api.models';

@Component({
  selector: 'app-data-table',
  imports: [],
  template: `
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            @for (column of columns; track column.key) {
              <th
                [style.width]="column.width || null"
                [style.text-align]="column.align || 'left'"
                [attr.aria-sort]="sort === column.key ? (dir === 'asc' ? 'ascending' : 'descending') : 'none'"
              >
                <button type="button" class="sort-button" (click)="sortChange.emit(column.key)">
                  {{ column.header }}
                  <span aria-hidden="true">{{ sort === column.key ? (dir === 'asc' ? '↑' : '↓') : '↕' }}</span>
                </button>
              </th>
            }
            @if (actionButtons.length) {
              <th class="actions-column">Acciones</th>
            }
          </tr>
        </thead>
        <tbody>
          @for (row of rows; track $index) {
            <tr>
              @for (column of columns; track column.key) {
                <td [style.text-align]="column.align || 'left'">{{ display(row, column.key) }}</td>
              }
              @if (actionButtons.length) {
                <td class="actions-column">
                  <div class="row-actions">
                    @for (actionButton of actionButtons; track actionButton.action) {
                      <button
                        type="button"
                        class="btn btn--ghost btn--sm"
                        [class.btn--danger-text]="actionButton.action === 'delete'"
                        (click)="rowAction.emit({ action: actionButton.action, row })"
                      >
                        {{ actionButton.label }}
                      </button>
                    }
                  </div>
                </td>
              }
            </tr>
          } @empty {
            <tr>
              <td [attr.colspan]="columns.length + (actionButtons.length ? 1 : 0)" class="empty">No hay registros para mostrar.</td>
            </tr>
          }
        </tbody>
      </table>
    </div>
    @if (total > pageSize) {
      <nav class="pagination" aria-label="Paginación de resultados">
        <span>Página {{ page }} de {{ totalPages }}</span>
        <button type="button" class="btn btn--ghost" [disabled]="page <= 1" (click)="pageChange.emit(page - 1)">
          Anterior
        </button>
        <button type="button" class="btn btn--ghost" [disabled]="page >= totalPages" (click)="pageChange.emit(page + 1)">
          Siguiente
        </button>
      </nav>
    }
  `,
  styles: [
    `
      .table-wrap { overflow-x: auto; border: 1px solid var(--border); border-radius: 0.85rem; background: var(--surface); }
      table { width: 100%; border-collapse: collapse; min-width: 40rem; font-size: 0.9rem; }
      th, td { padding: 0.75rem 0.9rem; border-bottom: 1px solid var(--border); }
      th { background: var(--surface-alt); font-size: 0.78rem; text-transform: uppercase; letter-spacing: 0.04em; }
      tbody tr:last-child td { border-bottom: 0; }
      .sort-button { background: none; border: 0; font: inherit; font-weight: 700; color: inherit; cursor: pointer; min-height: 44px; }
      .pagination { display: flex; align-items: center; justify-content: flex-end; gap: 0.75rem; margin-top: 0.85rem; font-size: 0.85rem; color: var(--text-muted); }
      .actions-column { text-align: right; }
      .row-actions { display: flex; justify-content: flex-end; gap: 0.35rem; flex-wrap: wrap; }
      .empty { text-align: center; color: var(--text-muted); padding: 2rem; }
    `,
  ],
})
export class DataTableComponent {
  @Input() columns: TableColumn[] = [];
  @Input() rows: Record<string, unknown>[] = [];
  @Input() page = 1;
  @Input() pageSize = 10;
  @Input() total = 0;
  @Input() sort = '';
  @Input() dir: 'asc' | 'desc' = 'asc';
  @Input() actionButtons: { action: string; label: string }[] = [];
  @Output() readonly pageChange = new EventEmitter<number>();
  @Output() readonly sortChange = new EventEmitter<string>();
  @Output() readonly rowAction = new EventEmitter<{ action: string; row: Record<string, unknown> }>();

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.total / this.pageSize));
  }

  display(row: Record<string, unknown>, key: string): string {
    const value = row[key];
    if (value === null || value === undefined || value === '') {
      return '—';
    }
    return typeof value === 'boolean' ? (value ? 'Sí' : 'No') : String(value);
  }
}
