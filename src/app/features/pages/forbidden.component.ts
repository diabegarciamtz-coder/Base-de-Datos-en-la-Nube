import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-forbidden',
  imports: [RouterLink],
  template: `
    <main class="status-page" id="contenido-principal">
      <span class="status-page__code" aria-hidden="true">403</span>
      <h1>Acceso no autorizado</h1>
      <p>No tienes permiso para ver esta sección del sistema.</p>
      <a class="btn" routerLink="/app/resultados">Ir al panel</a>
    </main>
  `,
  styles: [
    `
      .status-page { min-height: 70vh; display: grid; place-content: center; justify-items: center; text-align: center; gap: 0.5rem; padding: 2rem; }
      .status-page__code { font-size: 5rem; font-weight: 800; color: var(--primary); line-height: 1; }
    `,
  ],
})
export class ForbiddenComponent {}
