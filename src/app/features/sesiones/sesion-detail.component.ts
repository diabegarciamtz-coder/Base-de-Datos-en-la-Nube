import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { SesionesService } from '../../core/data/sesiones.service';
import { ParticipacionResumen, SesionEvento, SesionResumen } from '../../core/models/domain.models';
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
  selector: 'app-sesion-detail',
  imports: [RouterLink, LoaderComponent, ConfirmDialogComponent],
  template: `
    <header class="page-header">
      <div>
        <h1>Detalle de la sesión</h1>
        <p>Contadores en vivo de las participaciones del grupo.</p>
      </div>
      <a class="btn btn--ghost" routerLink="/app/sesiones">Volver al listado</a>
    </header>

    @if (error()) {
      <p class="notice notice--danger" role="alert">{{ error() }}</p>
    }

    @if (cargando() && !sesion()) {
      <app-loader label="Cargando sesión…" />
    } @else if (sesion(); as datos) {
      <section class="card resumen">
        <div class="resumen__datos">
          <div>
            <span class="resumen__etiqueta">Grupo</span>
            <strong class="resumen__valor">{{ datos.grupo }}</strong>
          </div>
          <div>
            <span class="resumen__etiqueta">Fecha</span>
            <strong class="resumen__valor">{{ formatearFecha(datos.fecha) }}</strong>
          </div>
          <div>
            <span class="resumen__etiqueta">Horario</span>
            <strong class="resumen__valor">{{ rangoHorario(datos.inicio, datos.fin) }}</strong>
          </div>
          <div>
            <span class="resumen__etiqueta">Cuestionario</span>
            <strong class="resumen__valor">{{ datos.cuestionario }}</strong>
          </div>
          <div>
            <span class="resumen__etiqueta">Estado</span>
            <span [class]="claseEstado(datos.estado)">{{ etiquetaEstado(datos.estado) }}</span>
          </div>
        </div>

        <div class="resumen__acciones">
          @if (datos.estado === 'abierta') {
            <button type="button" class="btn btn--danger" (click)="cerrar()">Cerrar sesión</button>
          } @else {
            <button type="button" class="btn" (click)="abrir()">Abrir sesión</button>
          }
        </div>
      </section>

      <section class="grid grid--3">
        <div class="card stat">
          <span class="stat__value">{{ participaciones().length }}</span>
          <span class="stat__label">Alumnos que entraron</span>
        </div>
        <div class="card stat">
          <span class="stat__value">{{ datos.enviadas }}</span>
          <span class="stat__label">Evaluaciones enviadas</span>
        </div>
        <div class="card stat">
          <span class="stat__value">{{ porcentaje() }}%</span>
          <span class="stat__label">De {{ datos.num_alumnos }} alumnos del grupo</span>
        </div>
      </section>

      <div class="progress" role="img" [attr.aria-label]="'Participación del ' + porcentaje() + '%'">
        <div class="progress__bar" [style.width.%]="porcentaje()"></div>
      </div>

      <section class="card card--flush">
        <h2 class="panel-titulo">Participaciones anónimas</h2>
        <table class="data-table">
          <caption class="sr-only">Participaciones de la sesión</caption>
          <thead>
            <tr>
              <th>Código</th>
              <th>Entrada</th>
              <th>Envío</th>
              <th>Estado</th>
            </tr>
          </thead>
          <tbody>
            @for (participacion of participaciones(); track participacion.id_participacion) {
              <tr>
                <td><strong>{{ participacion.codigo }}</strong></td>
                <td>{{ fechaHora(participacion.creada_en) }}</td>
                <td>{{ participacion.enviada_en ? fechaHora(participacion.enviada_en) : '—' }}</td>
                <td>
                  <span class="badge" [class.badge--success]="participacion.enviada" [class.badge--warning]="!participacion.enviada">
                    {{ participacion.enviada ? 'Enviada' : 'En curso' }}
                  </span>
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="4" class="empty-state">Todavía no ha entrado ningún alumno.</td>
              </tr>
            }
          </tbody>
        </table>
      </section>

      <section class="card">
        <h2 class="panel-titulo">Bitácora</h2>
        <ul class="bitacora">
          @for (evento of eventos(); track evento.id_evento) {
            <li>
              <strong>{{ etiquetaEvento(evento.accion) }}</strong>
              <span>{{ fechaHora(evento.fecha) }}</span>
            </li>
          } @empty {
            <li class="empty-state">Sin eventos registrados.</li>
          }
        </ul>
      </section>
    }

    <app-confirm-dialog
      [visible]="confirmandoCierre()"
      title="Cerrar sesión"
      message="Los alumnos que aún no envían su evaluación no podrán hacerlo. ¿Deseas continuar?"
      confirmLabel="Sí, cerrar"
      [danger]="true"
      id="cerrar-sesion-detalle"
      (confirmed)="confirmarCierre()"
      (cancelled)="confirmandoCierre.set(false)"
    />
  `,
  styles: [
    `
      .resumen { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 20px; }
      .resumen__datos { display: flex; flex-wrap: wrap; gap: 32px; }
      .resumen__etiqueta { display: block; font-size: 13px; color: var(--text-muted); margin-bottom: 4px; }
      .resumen__valor { font-size: 16px; }
      .panel-titulo { font-size: 18px; margin: 0; padding: 16px; }
      .bitacora { margin: 0; padding: 0; list-style: none; display: grid; gap: 10px; }
      .bitacora li { display: flex; justify-content: space-between; gap: 12px; font-size: 14px; }
      .bitacora span { color: var(--text-muted); }
      .sr-only {
        position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px;
        overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0;
      }
      @media (max-width: 700px) {
        .resumen, .resumen__datos { flex-direction: column; align-items: stretch; gap: 16px; }
        .resumen__acciones .btn { width: 100%; }
      }
    `,
  ],
})
export class SesionDetailComponent implements OnInit, OnDestroy {
  private readonly servicio = inject(SesionesService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationService);

  readonly sesion = signal<SesionResumen | null>(null);
  readonly participaciones = signal<ParticipacionResumen[]>([]);
  readonly eventos = signal<SesionEvento[]>([]);
  readonly cargando = signal(true);
  readonly error = signal('');
  readonly confirmandoCierre = signal(false);

  readonly claseEstado = claseEstado;
  readonly etiquetaEstado = etiquetaEstado;
  readonly formatearFecha = formatearFecha;
  readonly rangoHorario = rangoHorario;

  readonly porcentaje = computed(() => {
    const datos = this.sesion();
    return datos ? porcentajeParticipacion(datos.enviadas, datos.num_alumnos) : 0;
  });

  readonly fechaHora = (valor: string): string => {
    const fecha = new Date(valor);
    if (Number.isNaN(fecha.getTime())) {
      return valor || '—';
    }
    return `${fecha.toLocaleDateString('es-MX')} ${fecha.toLocaleTimeString('es-MX', {
      hour: '2-digit',
      minute: '2-digit',
    })}`;
  };

  private id = 0;
  private intervalo: ReturnType<typeof setInterval> | null = null;

  ngOnInit(): void {
    const parametro = this.route.snapshot.paramMap.get('id');
    const id = Number(parametro);
    if (!parametro || !Number.isInteger(id) || id <= 0) {
      void this.router.navigate(['/app/sesiones']);
      return;
    }
    this.id = id;
    void this.cargar();
    this.intervalo = setInterval(() => void this.cargar(true), 15000);
  }

  ngOnDestroy(): void {
    if (this.intervalo) {
      clearInterval(this.intervalo);
    }
  }

  etiquetaEvento(accion: SesionEvento['accion']): string {
    if (accion === 'creada') {
      return 'Sesión creada';
    }
    return accion === 'abierta' ? 'Sesión abierta' : 'Sesión cerrada';
  }

  async cargar(silencioso = false): Promise<void> {
    if (!silencioso) {
      this.cargando.set(true);
    }
    this.error.set('');
    try {
      const [sesion, participaciones, eventos] = await Promise.all([
        this.servicio.obtener(this.id),
        this.servicio.participaciones(this.id),
        this.servicio.eventos(this.id),
      ]);
      if (!sesion) {
        this.error.set('La sesión no existe o fue eliminada.');
        return;
      }
      this.sesion.set(sesion);
      this.participaciones.set(participaciones);
      this.eventos.set(eventos);
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'No fue posible cargar la sesión.');
    } finally {
      this.cargando.set(false);
    }
  }

  async abrir(): Promise<void> {
    try {
      await this.servicio.abrir(this.id);
      this.notifications.success('La sesión quedó abierta.');
      await this.cargar(true);
    } catch (error) {
      this.notifications.error(error instanceof Error ? error.message : 'No fue posible abrir la sesión.');
    }
  }

  cerrar(): void {
    this.confirmandoCierre.set(true);
  }

  async confirmarCierre(): Promise<void> {
    this.confirmandoCierre.set(false);
    try {
      await this.servicio.cerrar(this.id);
      this.notifications.success('La sesión se cerró.');
      await this.cargar(true);
    } catch (error) {
      this.notifications.error(error instanceof Error ? error.message : 'No fue posible cerrar la sesión.');
    }
  }
}
