import { A11yModule } from '@angular/cdk/a11y';
import { Component, EventEmitter, HostListener, Input, Output } from '@angular/core';

@Component({
  selector: 'app-confirm-dialog',
  imports: [A11yModule],
  template: `
    @if (visible) {
      <div class="dialog-backdrop">
        <section
          class="dialog"
          role="dialog"
          aria-modal="true"
          cdkTrapFocus
          [cdkTrapFocusAutoCapture]="true"
          [attr.aria-labelledby]="'dialog-title-' + id"
        >
          <h2 [id]="'dialog-title-' + id">{{ title }}</h2>
          <p>{{ message }}</p>
          <div class="dialog__actions">
            <button type="button" class="btn btn--ghost" cdkFocusInitial (click)="cancelled.emit()">Cancelar</button>
            <button type="button" class="btn" [class.btn--danger]="danger" (click)="confirmed.emit()">
              {{ confirmLabel }}
            </button>
          </div>
        </section>
      </div>
    }
  `,
  styles: [
    `
      .dialog-backdrop {
        position: fixed;
        inset: 0;
        z-index: 1500;
        display: grid;
        place-items: center;
        padding: 1rem;
        background: rgb(15 23 42 / 55%);
      }
      .dialog {
        width: min(28rem, 100%);
        background: var(--surface);
        border-radius: 1rem;
        padding: 1.5rem;
        box-shadow: var(--shadow-lg);
      }
      .dialog h2 { margin-top: 0; font-size: 1.15rem; }
      .dialog p { color: var(--text-muted); line-height: 1.5; }
      .dialog__actions { display: flex; justify-content: flex-end; gap: 0.75rem; margin-top: 1.5rem; }
    `,
  ],
})
export class ConfirmDialogComponent {
  @Input() visible = false;
  @Input() title = 'Confirmar acción';
  @Input() message = '¿Deseas continuar?';
  @Input() confirmLabel = 'Confirmar';
  @Input() danger = false;
  @Input() id = 'confirm';
  @Output() readonly confirmed = new EventEmitter<void>();
  @Output() readonly cancelled = new EventEmitter<void>();

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.visible) {
      this.cancelled.emit();
    }
  }
}
