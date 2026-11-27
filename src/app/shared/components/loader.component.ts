import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-loader',
  imports: [],
  template: `
    <div class="loader" role="status" [attr.aria-label]="label">
      <span class="loader__spinner" aria-hidden="true"></span>
      @if (label) {
        <span>{{ label }}</span>
      }
    </div>
  `,
  styles: [
    `
      .loader {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 0.75rem;
        padding: 2rem;
        color: var(--text-muted);
        font-size: 0.9rem;
      }
      .loader__spinner {
        width: 1.5rem;
        height: 1.5rem;
        border: 3px solid var(--border);
        border-top-color: var(--primary);
        border-radius: 50%;
        animation: spin 0.8s linear infinite;
      }
      @keyframes spin { to { transform: rotate(360deg); } }
    `,
  ],
})
export class LoaderComponent {
  @Input() label = 'Cargando…';
}
