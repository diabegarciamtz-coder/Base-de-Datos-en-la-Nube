import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SesionesService } from '../../core/data/sesiones.service';
import { SesionResumen } from '../../core/models/domain.models';
import { NotificationService } from '../../core/services/notification.service';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';
import { LoaderComponent } from '../../shared/components/loader.component';
import {
  claseEstado,
  etiquetaEstado,
  formatearFecha,
  porcentajeParticipacion,
  rangoHorario,
} from './sesiones.helpers';

@Component({
  selector: 'app-sesion-list',
  imports: [RouterLink, LoaderComponent, ConfirmDialogComponent],
  template: `
    <header class="page-header">
      <div>
        <h1>Sesiones de evaluación</h1>
        <p>Cada sesión abre la evaluación de un grupo durante una ventana de tiempo.</p>
      </div>
      <div class="cabecera-acciones">
        <button type="button" class="btn btn--ghost" (click)="cargar()" [disabled]="cargando()">
          Actualizar
        </button>
        <a class="btn" routerLink="/app/sesiones/nueva">Nueva sesión</a>
      </div>
    </header>

    @if (error()) {
      <p class="notice notice--danger" role="alert">{{ error() }}</p>
    }

    @if (cargando()) {
      <app-loader label="Cargando sesiones…" />
    } @else {
      <section class="card card--flush">
        <table class="data-table">
          <caption class="sr-only">Sesiones de evaluación registradas</caption>
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Grupo</th>
              <th>Cuestionario</th>
              <th>Horario</th>
              <th>Estado</th>
              <th>Participación</th>
              <th class="acciones">Acciones</th>
            </tr>
          </thead>
          <tbody>
            @for (sesion of sesiones(); track sesion.id_sesion) {
              <tr>
                <td>{{ formatearFecha(sesion.fecha) }}</td>
                <td><strong>{{ sesion.grupo }}</strong></td>
                <td>{{ sesion.cuestionario }}</td>
                <td>{{ rangoHorario(sesion.inicio, sesion.fin) }}</td>
                <td><span [class]="claseEstado(sesion.estado)">{{ etiquetaEstado(sesion.estado) }}</span></td>
                <td>
                  <span class="participacion">
                    {{ sesion.enviadas }} / {{ sesion.num_alumnos }}
                    <span class="participacion__pct">({{ porcentaje(sesion) }}%)</span>
                  </span>
                </td>
                <td class="acciones">
                  @if (sesion.estado !== 'abierta') {
                    <button type="button" class="btn btn--ghost btn--sm" (click)="abrir(sesion)">
                      Abrir
                    </button>
                  } @else {
                    <button type="button" class="btn btn--ghost btn--sm" (click)="cerrar(sesion)">
                      Cerrar
                    </button>
                  }
                  <a class="btn btn--ghost btn--sm" [routerLink]="['/app/sesiones', sesion.id_sesion]">
                    Detalle
                  </a>
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="7" class="empty-state">
                  No hay sesiones registradas. Crea la primera para que los alumnos puedan evaluar.
                </td>
              </tr>
            }
          </tbody>
        </table>
      </section>
    }

    <app-confirm-dialog
      [visible]="porCerrar() !== null"
      title="Cerrar sesión"
      [message]="mensajeCierre()"
      confirmLabel="Sí, cerrar"
      [danger]="true"
      id="cerrar-sesion"
      (confirmed)="confirmarCierre()"
      (cancelled)="porCerrar.set(null)"
    />
  `,
  styles: [
    `
      .cabecera-acciones { display: flex; gap: 12px; }
      .acciones { text-align: right; white-space: nowrap; }
      .acciones .btn { margin-left: 4px; }
      .participacion { font-variant-numeric: tabular-nums; }
      .participacion__pct { color: var(--text-muted); font-size: 13px; }
      .sr-only {
        position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px;
        overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0;
      }
      @media (max-width: 700px) {
        .cabecera-acciones { flex-direction: column; width: 100%; }
        .acciones { text-align: left; }
        .acciones .btn { margin: 0 4px 4px 0; }
      }
    `,
  ],
})
export class SesionListComponent implements OnInit, OnDestroy {
  private readonly servicio = inject(SesionesService);
  private readonly notifications = inject(NotificationService);

  readonly sesiones = signal<SesionResumen[]>([]);
  readonly cargando = signal(true);
  readonly error = signal('');
  readonly porCerrar = signal<SesionResumen | null>(null);

  readonly claseEstado = claseEstado;
  readonly etiquetaEstado = etiquetaEstado;
  readonly formatearFecha = formatearFecha;
  readonly rangoHorario = rangoHorario;

  private intervalo: ReturnType<typeof setInterval> | null = null;

  ngOnInit(): void {
    void this.cargar();
    this.intervalo = setInterval(() => {
      if (!this.cargando() && this.porCerrar() === null) {
        void this.cargar(true);
      }
    }, 30000);
  }

  ngOnDestroy(): void {
    if (this.intervalo) {
      clearInterval(this.intervalo);
    }
  }

  porcentaje(sesion: SesionResumen): number {
    return porcentajeParticipacion(sesion.enviadas, sesion.num_alumnos);
  }

  async cargar(silencioso = false): Promise<void> {
    if (!silencioso) {
      this.cargando.set(true);
    }
    this.error.set('');
    try {
      this.sesiones.set(await this.servicio.listar());
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'No fue posible cargar las sesiones.');
    } finally {
      this.cargando.set(false);
    }
  }

  async abrir(sesion: SesionResumen): Promise<void> {
    try {
      await this.servicio.abrir(sesion.id_sesion);
      this.notifications.success(`La sesión del grupo ${sesion.grupo} quedó abierta.`);
      await this.cargar(true);
    } catch (error) {
      this.notifications.error(error instanceof Error ? error.message : 'No fue posible abrir la sesión.');
    }
  }

  cerrar(sesion: SesionResumen): void {
    this.porCerrar.set(sesion);
  }

  mensajeCierre(): string {
    const sesion = this.porCerrar();
    if (!sesion) {
      return '';
    }
    return `Se cerrará la evaluación del grupo ${sesion.grupo}. Los alumnos que aún no envían no podrán hacerlo. ¿Deseas continuar?`;
  }

  async confirmarCierre(): Promise<void> {
    const sesion = this.porCerrar();
    if (!sesion) {
      return;
    }
    this.porCerrar.set(null);
    try {
      await this.servicio.cerrar(sesion.id_sesion);
      this.notifications.success('La sesión se cerró.');
      await this.cargar(true);
    } catch (error) {
      this.notifications.error(error instanceof Error ? error.message : 'No fue posible cerrar la sesión.');
    }
  }
}
