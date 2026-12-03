import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found',
  imports: [RouterLink],
  template: `
    <main class="status-page" id="contenido-principal">
      <span class="status-page__code" aria-hidden="true">404</span>
      <h1>Página no encontrada</h1>
      <p>La ruta que buscas no existe o fue movida.</p>
      <a class="btn" routerLink="/app/resultados">Volver al inicio</a>
    </main>
  `,
  styles: [
    `
      .status-page { min-height: 70vh; display: grid; place-content: center; justify-items: center; text-align: center; gap: 0.5rem; padding: 2rem; }
      .status-page__code { font-size: 5rem; font-weight: 800; color: var(--primary); line-height: 1; }
    `,
  ],
})
export class NotFoundComponent {}
