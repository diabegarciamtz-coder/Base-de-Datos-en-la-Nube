import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-error-page',
  imports: [RouterLink],
  template: `
    <main class="status-page" id="contenido-principal">
      <span class="status-page__code" aria-hidden="true">500</span>
      <h1>Algo salió mal</h1>
      <p>Ocurrió un error inesperado. Intenta recargar la página.</p>
      <a class="btn" routerLink="/app/resultados">Ir al panel</a>
    </main>
  `,
  styles: [
    `
      .status-page { min-height: 70vh; display: grid; place-content: center; justify-items: center; text-align: center; gap: 0.5rem; padding: 2rem; }
      .status-page__code { font-size: 5rem; font-weight: 800; color: var(--danger); line-height: 1; }
    `,
  ],
})
export class ErrorPageComponent {}
