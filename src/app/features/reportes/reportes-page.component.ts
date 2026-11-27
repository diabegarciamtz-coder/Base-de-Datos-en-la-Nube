import { Component, computed, inject } from '@angular/core';
import { AuthService } from '../../core/auth/auth.service';
import { MisResultadosComponent } from './mis-resultados.component';
import { ResultadosAdminComponent } from './resultados-admin.component';

@Component({
  selector: 'app-reportes-page',
  imports: [MisResultadosComponent, ResultadosAdminComponent],
  template: `
    <div class="rp">
      @if (esProfesor()) {
        <app-mis-resultados />
      } @else if (esAdmin()) {
        <app-resultados-admin />
      } @else {
        <p class="notice notice--danger" role="alert">Acceso denegado a los resultados.</p>
      }
    </div>
  `,
  styles: [
    `
      :host { display: block; }
      .rp { display: grid; gap: 1rem; }
      @media print { .rp { display: block; } }
    `,
  ],
})
export class ReportesPageComponent {
  private readonly auth = inject(AuthService);

  readonly esProfesor = computed(() => this.auth.usuario()?.rol === 'PROFESOR');
  readonly esAdmin = computed(() => this.auth.usuario()?.rol === 'ADMIN');
}
