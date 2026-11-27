import { Component, EventEmitter, Input, Output } from '@angular/core';
import { SelectOption } from '../../core/models/api.models';

@Component({
  selector: 'app-select',
  imports: [],
  template: `
    <div class="field">
      @if (label) {
        <label [attr.for]="id">{{ label }}</label>
      }
      <select
        [id]="id"
        [value]="value"
        [disabled]="disabled"
        (change)="onChange($event)"
        [attr.aria-label]="ariaLabel || label || null"
      >
        @if (placeholder) {
          <option value="">{{ placeholder }}</option>
        }
        @for (option of options; track option.value) {
          <option [value]="option.value">{{ option.label }}</option>
        }
      </select>
    </div>
  `,
  styles: [
    `
      .field { display: grid; gap: 0.35rem; }
      label { font-size: 0.82rem; font-weight: 600; color: var(--text-muted); }
      select { min-height: 44px; }
    `,
  ],
})
export class SelectComponent {
  @Input() id = 'select';
  @Input() label = '';
  @Input() ariaLabel = '';
  @Input() placeholder = '';
  @Input() options: SelectOption[] = [];
  @Input() value = '';
  @Input() disabled = false;
  @Output() readonly valueChange = new EventEmitter<string>();

  onChange(event: Event): void {
    this.valueChange.emit((event.target as HTMLSelectElement).value);
  }
}
