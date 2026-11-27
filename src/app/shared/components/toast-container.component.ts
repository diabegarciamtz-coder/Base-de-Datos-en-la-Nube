import { Component, inject } from '@angular/core';
import { NotificationService } from '../../core/services/notification.service';

@Component({
  selector: 'app-toast-container',
  imports: [],
  template: `
    <div class="toast-region" role="region" aria-label="Notificaciones" aria-live="polite">
      @for (item of notifications.items(); track item.id) {
        <div class="toast" [class]="'toast toast--' + item.type" role="status">
          <span class="toast__icon" aria-hidden="true">
            {{ item.type === 'success' ? '✓' : item.type === 'error' ? '!' : item.type === 'warning' ? '△' : 'i' }}
          </span>
          <span>{{ item.message }}</span>
          <button type="button" class="toast__close" (click)="notifications.dismiss(item.id)" [attr.aria-label]="'Cerrar notificación'">
            ×
          </button>
        </div>
      }
    </div>
  `,
  styles: [
    `
      .toast-region {
        position: fixed;
        right: 1rem;
        top: 1rem;
        z-index: 2000;
        display: grid;
        gap: 0.5rem;
        max-width: min(24rem, calc(100vw - 2rem));
      }
      .toast {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        padding: 0.85rem 1rem;
        border-radius: 0.75rem;
        background: var(--surface);
        color: var(--text);
        box-shadow: var(--shadow-lg);
        border-left: 4px solid var(--primary);
        font-size: 0.9rem;
      }
      .toast--success { border-left-color: var(--success); }
      .toast--error { border-left-color: var(--danger); }
      .toast--warning { border-left-color: var(--warning); }
      .toast__icon {
        display: grid;
        place-items: center;
        width: 1.5rem;
        height: 1.5rem;
        border-radius: 50%;
        background: var(--primary-soft);
        color: var(--primary-dark);
        font-weight: 700;
        flex-shrink: 0;
      }
      .toast__close {
        margin-left: auto;
        background: none;
        border: 0;
        font-size: 1.25rem;
        cursor: pointer;
        color: var(--text-muted);
        min-width: 44px;
        min-height: 44px;
      }
    `,
  ],
})
export class ToastContainerComponent {
  readonly notifications = inject(NotificationService);
}
