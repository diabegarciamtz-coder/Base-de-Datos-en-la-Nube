import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatToolbarModule } from '@angular/material/toolbar';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, distinctUntilChanged, forkJoin, map, merge, of, Subject, switchMap, tap, timer } from 'rxjs';
import { SESIONES_API, CATALOGOS_API } from '../../core/api/api.tokens';
import { BitacoraEntrada, ImparticionDetalle, Sesion, SesionEstado } from '../../core/models/domain.models';
import { NotificationService } from '../../core/services/notification.service';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';
import {
  claseEstado as claseEstadoHelper,
  crearRelojServidor,
  estadoEnMomento,
  etiquetaEstado as etiquetaEstadoHelper,
  finSesion,
  formatearFecha,
  formatearHora,
  mensajeApi,
  porcentajeParticipacion,
} from './sesiones.helpers';

type AccionSesion = 'abrir' | 'cerrar';

@Component({
  selector: 'app-sesion-detail',
  imports: [
    RouterLink,
    MatToolbarModule,
    MatCardModule,
    MatButtonModule,
    MatProgressBarModule,
    ConfirmDialogComponent,
  ],
  template: `
    <mat-toolbar class="cabecera">
      <span>Detalle de sesión</span>
      <span class="cabecera__espacio"></span>
      <a mat-stroked-button routerLink="/app/sesiones">Volver al listado</a>
    </mat-toolbar>

    <main class="contenido">
      @if (error()) {
        <p class="notice notice--danger" role="alert">{{ error() }}</p>
      }
      @if (cargando()) {
        <p class="notice" role="status">Cargando sesión…</p>
      }

      @if (sesion(); as sesion) {
        <section class="card resumen" aria-labelledby="sesion-titulo">
          <div>
            <h1 id="sesion-titulo">Sesión {{ sesion.codigoAcceso }}</h1>
            <p class="contexto">
              {{ imparticion()?.grupo ?? '—' }} · {{ imparticion()?.materia ?? '—' }} ·
              {{ imparticion()?.profesor ?? '—' }}
            </p>
          </div>
          @if (estado(); as estado) {
            <span [class]="claseEstado(estado)">{{ etiquetaEstado(estado) }}</span>
          }
        </section>

        <section class="grid grid--4" aria-label="Datos de la sesión">
          <div class="card stat">
            <span class="stat__label">Inicio</span>
            <span class="stat__valor">{{ formatearFecha(sesion.inicio) }}</span>
          </div>
          <div class="card stat">
            <span class="stat__label">Fin</span>
            <span class="stat__valor">{{ formatearFecha(sesion.fin) }}</span>
          </div>
          <div class="card stat">
            <span class="stat__label">Código de acceso</span>
            <span class="stat__valor">{{ sesion.codigoAcceso }}</span>
          </div>
          <div class="card stat">
            <span class="stat__label">Hora del servidor</span>
            <span class="stat__valor" role="timer">{{ horaTexto() }}</span>
          </div>
        </section>

        <section class="card" aria-labelledby="participacion-titulo">
          <h2 id="participacion-titulo">Participación</h2>
          <p class="participacion" aria-live="polite">
            {{ sesion.participantes }} de {{ sesion.totalAlumnos }} alumnos han contestado
          </p>
          <mat-progress-bar
            mode="determinate"
            [value]="porcentaje()"
            aria-label="Porcentaje de alumnos que han contestado"
          />
        </section>

        <section class="card" aria-labelledby="acciones-titulo">
          <h2 id="acciones-titulo">Estado de la sesión</h2>
          @if (estado() === 'PROGRAMADA') {
            <button mat-flat-button type="button" [disabled]="ocupado()" (click)="pedirAccion('abrir')">
              Abrir sesión
            </button>
          }
          @if (estado() === 'ABIERTA') {
            <button mat-flat-button type="button" [disabled]="ocupado()" (click)="pedirAccion('cerrar')">
              Cerrar sesión
            </button>
          }
          @if (sesion.cierreAutomatico) {
            <p class="notice notice--info">La sesión se cerró automáticamente al llegar la hora fin.</p>
          }
        </section>

        <section class="card card--flush" aria-labelledby="bitacora-titulo">
          <h2 id="bitacora-titulo" class="bitacora__titulo">Bitácora</h2>
          <div class="table-wrap">
            <table class="data-table">
              <caption class="visually-hidden">Movimientos de creación, apertura y cierre de la sesión</caption>
              <thead>
                <tr>
                  <th scope="col">Acción</th>
                  <th scope="col">Fecha y hora</th>
                  <th scope="col">Usuario</th>
                </tr>
              </thead>
              <tbody>
                @for (entrada of bitacora(); track entrada.id) {
                  <tr>
                    <td>{{ entrada.accion }}</td>
                    <td>{{ formatearFecha(entrada.fecha) }}</td>
                    <td>{{ entrada.usuario }}</td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="3" class="vacio">Todavía no hay movimientos registrados.</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </section>
      }

      <app-confirm-dialog
        [visible]="accionPendiente() !== null"
        title="Confirmar acción"
        [message]="mensajeConfirmacion()"
        [confirmLabel]="accionPendiente() === 'abrir' ? 'Abrir sesión' : 'Cerrar sesión'"
        [danger]="accionPendiente() === 'cerrar'"
        (confirmed)="confirmarAccion()"
        (cancelled)="cancelarAccion()"
      />
    </main>
  `,
  styles: [
    `
      .cabecera { background: #1f3a5f; color: #fff; display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; }
      .cabecera__espacio { flex: 1 1 auto; }
      .contenido { max-width: 1100px; margin: 0 auto; padding: 1.25rem; display: grid; gap: 1rem; }
      .resumen { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 1rem; }
      .contexto { color: var(--text-muted); margin: 0; }
      h2 { font-size: 18px; }
      .stat { gap: 0.5rem; }
      .stat__valor { font-size: 16px; font-weight: 600; word-break: break-word; }
      .participacion { font-weight: 600; }
      .bitacora__titulo { padding: 1rem 1rem 0; }
      .table-wrap { overflow-x: auto; }
      table { min-width: 34rem; }
      .vacio { text-align: center; color: var(--text-muted); padding: 2rem; }
      .notice { margin-bottom: 0; }
      .visually-hidden { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
      @media (max-width: 600px) { .contenido { padding: 0.75rem; } }
    `,
  ],
})
export class SesionDetailComponent implements OnInit {
  private readonly api = inject(SESIONES_API);
  private readonly catalogosApi = inject(CATALOGOS_API);
  private readonly notificacion = inject(NotificationService);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly recargar = new Subject<void>();
  private cierreAutomaticoDetectado = false;

  readonly ahoraMs = crearRelojServidor(this.api, this.destroyRef);
  readonly sesion = signal<Sesion | null>(null);
  readonly imparticion = signal<ImparticionDetalle | null>(null);
  readonly bitacora = signal<BitacoraEntrada[]>([]);
  readonly cargando = signal(true);
  readonly error = signal('');
  readonly ocupado = signal(false);
  readonly accionPendiente = signal<AccionSesion | null>(null);

  readonly estado = computed(() => {
    const sesion = this.sesion();
    return sesion ? estadoEnMomento(sesion, this.ahoraMs()) : null;
  });

  readonly porcentaje = computed(() => {
    const sesion = this.sesion();
    return sesion ? porcentajeParticipacion(sesion.participantes, sesion.totalAlumnos) : 0;
  });

  readonly mensajeConfirmacion = computed(() => {
    const sesion = this.sesion();
    if (!sesion) {
      return '';
    }
    return this.accionPendiente() === 'abrir'
      ? `¿Abrir la sesión ${sesion.codigoAcceso}? Los alumnos podrán contestar.`
      : `¿Cerrar la sesión ${sesion.codigoAcceso}? Los alumnos ya no podrán contestar.`;
  });

  ngOnInit(): void {
    this.route.paramMap
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        map((params) => Number(params.get('id'))),
        distinctUntilChanged(),
        switchMap((id) => {
          this.cierreAutomaticoDetectado = false;
          if (!Number.isInteger(id) || id <= 0) {
            this.error.set('Identificador de sesión no válido.');
            this.cargando.set(false);
            return of(null);
          }
          this.cargando.set(true);
          return merge(this.recargar, timer(0, 30000)).pipe(switchMap(() => this.cargar(id)));
        }),
      )
      .subscribe();

    timer(0, 5000)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.verificarCaducidad());
  }

  horaTexto(): string {
    return formatearHora(this.ahoraMs());
  }

  formatearFecha(valor: string): string {
    return valor ? formatearFecha(valor) : '—';
  }

  claseEstado(estado: SesionEstado): string {
    return claseEstadoHelper(estado);
  }

  etiquetaEstado(estado: SesionEstado): string {
    return etiquetaEstadoHelper(estado);
  }

  pedirAccion(tipo: AccionSesion): void {
    if (!this.ocupado()) {
      this.accionPendiente.set(tipo);
    }
  }

  cancelarAccion(): void {
    this.accionPendiente.set(null);
  }

  confirmarAccion(): void {
    const tipo = this.accionPendiente();
    this.accionPendiente.set(null);
    const sesion = this.sesion();
    if (!tipo || !sesion) {
      return;
    }
    this.ocupado.set(true);
    const peticion = tipo === 'abrir' ? this.api.abrirSesion(sesion.id) : this.api.cerrarSesion(sesion.id);
    peticion.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (actualizada) => {
        this.sesion.set(actualizada);
        this.ocupado.set(false);
        this.notificacion.success(
          tipo === 'abrir' ? 'La sesión se abrió correctamente.' : 'La sesión se cerró correctamente.',
        );
        this.recargar.next();
      },
      error: (error: unknown) => {
        this.ocupado.set(false);
        const mensaje = mensajeApi(
          error,
          tipo === 'abrir' ? 'No se pudo abrir la sesión.' : 'No se pudo cerrar la sesión.',
        );
        this.error.set(mensaje);
        this.notificacion.error(mensaje);
      },
    });
  }

  private cargar(id: number) {
    return forkJoin({
      sesion: this.api.obtenerSesion(id),
      bitacora: this.api.bitacoraSesion(id),
      imparticiones: this.catalogosApi.imparticiones({ pageSize: 500 }),
    }).pipe(
      tap((respuesta) => {
        this.sesion.set(respuesta.sesion);
        this.bitacora.set(respuesta.bitacora);
        this.imparticion.set(
          respuesta.imparticiones.items.find((item) => item.id === respuesta.sesion.imparticionId) ?? null,
        );
        this.cargando.set(false);
        this.error.set('');
        if (respuesta.sesion.estado !== 'ABIERTA') {
          this.cierreAutomaticoDetectado = false;
        }
      }),
      catchError((error: unknown) => {
        this.error.set(mensajeApi(error, 'No se pudo cargar la sesión.'));
        this.cargando.set(false);
        return of(null);
      }),
    );
  }

  private verificarCaducidad(): void {
    const sesion = this.sesion();
    const fin = sesion ? finSesion(sesion) : Number.NaN;
    if (
      !sesion ||
      this.cierreAutomaticoDetectado ||
      this.ocupado() ||
      sesion.estado !== 'ABIERTA' ||
      !Number.isFinite(fin) ||
      fin > this.ahoraMs()
    ) {
      return;
    }
    this.cierreAutomaticoDetectado = true;
    this.api
      .cerrarSesion(sesion.id, true)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (actualizada) => {
          this.sesion.set(actualizada);
          this.notificacion.info('La sesión se cerró automáticamente al llegar la hora fin.');
          this.recargar.next();
        },
        error: (error: unknown) => {
          this.cierreAutomaticoDetectado = false;
          this.error.set(mensajeApi(error, 'No se pudo aplicar el cierre automático.'));
        },
      });
  }
}
