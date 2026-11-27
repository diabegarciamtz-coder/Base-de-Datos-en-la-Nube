import { Component, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { CUESTIONARIOS_API } from '../../core/api/api.tokens';
import { Pregunta } from '../../core/models/domain.models';
import { NotificationService } from '../../core/services/notification.service';
import { LoaderComponent } from '../../shared/components/loader.component';
import { CuestionarioPreviewComponent } from './cuestionario-preview.component';
import { idDesdeRuta, mensajeError } from './cuestionarios.utils';

@Component({
  selector: 'app-cuestionario-preview-page',
  standalone: true,
  imports: [RouterLink, LoaderComponent, CuestionarioPreviewComponent],
  template: `
    <header class="cabecera">
      <div>
        <h1>Vista previa</h1>
        <p>Comprueba cómo verá el alumno la leyenda de preguntas.</p>
      </div>
      <a class="btn btn--claro" routerLink="/app/cuestionarios">Volver al listado</a>
    </header>

    @if (cargando()) {
      <app-loader label="Cargando vista previa…" />
    } @else if (error()) {
      <p class="notice notice--danger" role="alert">{{ error() }}</p>
    } @else {
      <section class="card" aria-label="Cuestionario">
        <h2>{{ nombre() }}</h2>
        <app-cuestionario-preview [preguntas]="preguntas()" />
      </section>
    }
  `,
  styles: [
    `
      .cabecera {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        margin-bottom: 1rem;
        padding: 1.25rem 1.5rem;
        border-radius: var(--radius);
        background: #1F3A5F;
        color: #ffffff;
        box-shadow: var(--shadow-sm);
      }

      .cabecera h1 { margin: 0 0 0.25rem; color: #ffffff; }
      .cabecera p { margin: 0; color: #dce6f2; }
      .btn--claro { background: #ffffff; border-color: #ffffff; color: #1F3A5F; }
      .btn--claro:hover:not(:disabled) { background: var(--primary-soft); }
      h2 { margin-bottom: 1rem; }

      @media (max-width: 640px) {
        .cabecera { align-items: flex-start; }
        .cabecera .btn { width: 100%; }
      }
    `,
  ],
})
export class CuestionarioPreviewPageComponent implements OnInit {
  private readonly api = inject(CUESTIONARIOS_API);
  private readonly notificaciones = inject(NotificationService);
  private readonly route = inject(ActivatedRoute);

  readonly cargando = signal(true);
  readonly error = signal('');
  readonly nombre = signal('');
  readonly preguntas = signal<Pregunta[]>([]);

  ngOnInit(): void {
    const id = idDesdeRuta(this.route.snapshot.paramMap.get('id'));
    if (id === null) {
      this.cargando.set(false);
      this.error.set('El identificador del cuestionario no es válido.');
      return;
    }
    this.api.obtenerCuestionario(id).subscribe({
      next: (cuestionario) => {
        this.nombre.set(cuestionario.nombre);
        this.preguntas.set(cuestionario.preguntas);
        this.cargando.set(false);
      },
      error: (error: unknown) => {
        this.cargando.set(false);
        const mensaje = mensajeError(error, 'No se pudo cargar la vista previa.');
        this.error.set(mensaje);
        this.notificaciones.error(mensaje);
      },
    });
  }
}
