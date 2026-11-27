import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatToolbarModule } from '@angular/material/toolbar';
import { Router, RouterLink } from '@angular/router';
import {
  catchError,
  concatMap,
  debounceTime,
  forkJoin,
  from,
  merge,
  of,
  Subject,
  switchMap,
  timer,
} from 'rxjs';
import { CATALOGOS_API, SESIONES_API } from '../../core/api/api.tokens';
import { Page, SelectOption } from '../../core/models/api.models';
import {
  Grupo,
  ImparticionDetalle,
  Materia,
  Profesor,
  Sesion,
  SesionEstado,
  SesionFiltros,
} from '../../core/models/domain.models';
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
} from './sesiones.helpers';

type FiltrosForm = FormGroup<{
  grupoId: FormControl<number | null>;
  profesorId: FormControl<number | null>;
  materiaId: FormControl<number | null>;
  fecha: FormControl<string>;
  estado: FormControl<SesionEstado | ''>;
}>;

type AccionSesion = 'abrir' | 'cerrar';

interface FilaSesion {
  id: number;
  codigo: string;
  grupo: string;
  profesor: string;
  materia: string;
  inicio: string;
  fin: string;
  estado: SesionEstado;
  participacion: string;
}

interface CatalogosLista {
  grupos: Grupo[];
  profesores: Profesor[];
  materias: Materia[];
  imparticiones: ImparticionDetalle[];
}

@Component({
  selector: 'app-sesion-list',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatToolbarModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    ConfirmDialogComponent,
  ],
  template: `
    <mat-toolbar class="cabecera">
      <span>Sesiones de evaluación</span>
      <span class="cabecera__espacio"></span>
      <a mat-flat-button routerLink="/app/sesiones/nueva">Nueva sesión</a>
      <a mat-stroked-button routerLink="/app/sesiones/nueva-lote">Nueva sesión en lote</a>
    </mat-toolbar>

    <main class="contenido">
      <p class="subtitulo">Consulta, abre y cierra las sesiones de evaluación de los grupos.</p>

      <form
        class="card filtros"
        [formGroup]="filtros"
        (ngSubmit)="aplicarFiltros($event)"
        aria-label="Filtros de sesiones"
      >
        <div class="grid grid--3">
          <mat-form-field appearance="outline">
            <mat-label>Grupo</mat-label>
            <mat-select formControlName="grupoId">
              <mat-option [value]="null">Todos los grupos</mat-option>
              @for (opcion of opcionesGrupo(); track opcion.value) {
                <mat-option [value]="opcion.value">{{ opcion.label }}</mat-option>
              }
            </mat-select>
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Profesor</mat-label>
            <mat-select formControlName="profesorId">
              <mat-option [value]="null">Todos los profesores</mat-option>
              @for (opcion of opcionesProfesor(); track opcion.value) {
                <mat-option [value]="opcion.value">{{ opcion.label }}</mat-option>
              }
            </mat-select>
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Materia</mat-label>
            <mat-select formControlName="materiaId">
              <mat-option [value]="null">Todas las materias</mat-option>
              @for (opcion of opcionesMateria(); track opcion.value) {
                <mat-option [value]="opcion.value">{{ opcion.label }}</mat-option>
              }
            </mat-select>
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Fecha de inicio</mat-label>
            <input matInput type="date" formControlName="fecha" />
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Estado</mat-label>
            <mat-select formControlName="estado">
              <mat-option value="">Todos los estados</mat-option>
              @for (estado of estados; track estado) {
                <mat-option [value]="estado">{{ etiquetaEstado(estado) }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
        </div>

        <div class="filtros__acciones">
          <button mat-flat-button type="submit">Aplicar filtros</button>
          <button mat-stroked-button type="button" (click)="limpiarFiltros()">Limpiar</button>
          <span class="reloj" aria-live="polite">Hora del servidor: {{ horaTexto() }}</span>
        </div>
      </form>

      @if (error()) {
        <p class="notice notice--danger" role="alert">{{ error() }}</p>
      }
      @if (cargando()) {
        <p class="notice" role="status">Cargando sesiones…</p>
      }

      <section class="card card--flush" aria-labelledby="listado-titulo">
        <h2 id="listado-titulo" class="visually-hidden">Listado de sesiones</h2>
        <div class="table-wrap">
          <table class="data-table">
            <caption class="visually-hidden">
              Sesiones de evaluación con grupo, profesor, materia, horario, estado y participación
            </caption>
            <thead>
              <tr>
                <th scope="col">Código</th>
                <th scope="col">Grupo</th>
                <th scope="col">Profesor</th>
                <th scope="col">Materia</th>
                <th scope="col">Inicio</th>
                <th scope="col">Fin</th>
                <th scope="col">Estado</th>
                <th scope="col">Participación</th>
                <th scope="col">Acciones</th>
              </tr>
            </thead>
            <tbody>
              @for (fila of filas(); track fila.id) {
                <tr>
                  <td><strong>{{ fila.codigo }}</strong></td>
                  <td>{{ fila.grupo }}</td>
                  <td>{{ fila.profesor }}</td>
                  <td>{{ fila.materia }}</td>
                  <td>{{ fila.inicio }}</td>
                  <td>{{ fila.fin }}</td>
                  <td><span [class]="claseEstado(fila.estado)">{{ etiquetaEstado(fila.estado) }}</span></td>
                  <td>{{ fila.participacion }}</td>
                  <td class="acciones">
                    <button mat-button type="button" (click)="verDetalle(fila.id)">Detalle</button>
                    @if (fila.estado === 'PROGRAMADA') {
                      <button
                        mat-button
                        type="button"
                        [disabled]="ocupado()"
                        (click)="pedirAccion('abrir', fila.id)"
                      >
                        Abrir
                      </button>
                    }
                    @if (fila.estado === 'ABIERTA') {
                      <button
                        mat-button
                        type="button"
                        [disabled]="ocupado()"
                        (click)="pedirAccion('cerrar', fila.id)"
                      >
                        Cerrar
                      </button>
                    }
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="9" class="vacio">No hay sesiones para los filtros seleccionados.</td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        @if (total() > pageSize) {
          <nav class="paginacion" aria-label="Paginación de sesiones">
            <span>Página {{ pagina() }} de {{ totalPaginas() }}</span>
            <button mat-stroked-button type="button" [disabled]="pagina() <= 1" (click)="cambiarPagina(-1)">
              Anterior
            </button>
            <button
              mat-stroked-button
              type="button"
              [disabled]="pagina() >= totalPaginas()"
              (click)="cambiarPagina(1)"
            >
              Siguiente
            </button>
          </nav>
        }
      </section>

      <app-confirm-dialog
        [visible]="accionPendiente() !== null"
        title="Confirmar acción"
        [message]="mensajeConfirmacion()"
        [confirmLabel]="accionPendiente()?.tipo === 'abrir' ? 'Abrir sesión' : 'Cerrar sesión'"
        [danger]="accionPendiente()?.tipo === 'cerrar'"
        (confirmed)="confirmarAccion()"
        (cancelled)="cancelarAccion()"
      />
    </main>
  `,
  styles: [
    `
      .cabecera { background: #1f3a5f; color: #fff; display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; }
      .cabecera__espacio { flex: 1 1 auto; }
      .contenido { max-width: 1200px; margin: 0 auto; padding: 1.25rem; }
      .subtitulo { color: var(--text-muted); margin: 0 0 1rem; }
      .filtros { display: grid; gap: 1rem; margin-bottom: 1rem; }
      .filtros__acciones { display: flex; flex-wrap: wrap; align-items: center; gap: 0.75rem; }
      .reloj { margin-left: auto; font-size: 13px; color: var(--text-muted); }
      .table-wrap { overflow-x: auto; }
      table { min-width: 62rem; }
      .acciones { text-align: right; white-space: nowrap; }
      .vacio { text-align: center; color: var(--text-muted); padding: 2rem; }
      .paginacion { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 0.75rem; padding: 0 1rem 1rem; font-size: 13px; color: var(--text-muted); }
      .visually-hidden { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
      @media (max-width: 600px) { .contenido { padding: 0.75rem; } .reloj { margin-left: 0; } }
    `,
  ],
})
export class SesionListComponent implements OnInit {
  private readonly api = inject(SESIONES_API);
  private readonly catalogosApi = inject(CATALOGOS_API);
  private readonly notificacion = inject(NotificationService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly recargar = new Subject<void>();
  private readonly cerradasPorCaducidad = new Set<number>();
  private cierreAutomaticoEnCurso = false;

  readonly ahoraMs = crearRelojServidor(this.api, this.destroyRef);
  readonly filtros: FiltrosForm = new FormGroup({
    grupoId: new FormControl<number | null>(null),
    profesorId: new FormControl<number | null>(null),
    materiaId: new FormControl<number | null>(null),
    fecha: new FormControl('', { nonNullable: true }),
    estado: new FormControl<SesionEstado | ''>('', { nonNullable: true }),
  });

  readonly estados: SesionEstado[] = ['PROGRAMADA', 'ABIERTA', 'CERRADA'];
  readonly pageSize = 10;
  readonly catalogos = signal<CatalogosLista>({ grupos: [], profesores: [], materias: [], imparticiones: [] });
  readonly sesiones = signal<Sesion[]>([]);
  readonly pagina = signal(1);
  readonly total = signal(0);
  readonly cargando = signal(true);
  readonly error = signal('');
  readonly ocupado = signal(false);
  readonly accionPendiente = signal<{ tipo: AccionSesion; id: number } | null>(null);

  readonly totalPaginas = computed(() => Math.max(1, Math.ceil(this.total() / this.pageSize)));

  readonly opcionesGrupo = computed<SelectOption[]>(() =>
    this.catalogos()
      .grupos.filter((grupo) => grupo.activo)
      .map((grupo) => ({ value: grupo.id, label: `${grupo.clave} · ${grupo.nombre}` })),
  );

  readonly opcionesProfesor = computed<SelectOption[]>(() =>
    this.catalogos()
      .profesores.filter((profesor) => profesor.activo)
      .map((profesor) => ({ value: profesor.id, label: `${profesor.clave} · ${profesor.nombre} ${profesor.apellidos}` })),
  );

  readonly opcionesMateria = computed<SelectOption[]>(() =>
    this.catalogos()
      .materias.filter((materia) => materia.activo)
      .map((materia) => ({ value: materia.id, label: `${materia.clave} · ${materia.nombre}` })),
  );

  readonly filas = computed<FilaSesion[]>(() => {
    const imparticiones = this.catalogos().imparticiones;
    const ahora = this.ahoraMs();
    return this.sesiones().map((sesion) => {
      const imparticion = imparticiones.find((item) => item.id === sesion.imparticionId);
      return {
        id: sesion.id,
        codigo: sesion.codigoAcceso,
        grupo: imparticion?.grupo ?? '—',
        profesor: imparticion?.profesor ?? '—',
        materia: imparticion?.materia ?? '—',
        inicio: formatearFecha(sesion.inicio),
        fin: formatearFecha(sesion.fin),
        estado: estadoEnMomento(sesion, ahora),
        participacion: `${sesion.participantes} de ${sesion.totalAlumnos} alumnos han contestado`,
      };
    });
  });

  readonly mensajeConfirmacion = computed(() => {
    const pendiente = this.accionPendiente();
    if (!pendiente) {
      return '';
    }
    const sesion = this.sesiones().find((item) => item.id === pendiente.id);
    const codigo = sesion?.codigoAcceso ?? '';
    return pendiente.tipo === 'abrir'
      ? `¿Abrir la sesión ${codigo}? Los alumnos podrán contestar.`
      : `¿Cerrar la sesión ${codigo}? Los alumnos ya no podrán contestar.`;
  });

  ngOnInit(): void {
    forkJoin({
      grupos: this.catalogosApi.grupos({ pageSize: 500 }),
      profesores: this.catalogosApi.profesores({ pageSize: 500 }),
      materias: this.catalogosApi.materias({ pageSize: 500 }),
      imparticiones: this.catalogosApi.imparticiones({ pageSize: 500 }),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (catalogos) => {
          this.catalogos.set({
            grupos: catalogos.grupos.items,
            profesores: catalogos.profesores.items,
            materias: catalogos.materias.items,
            imparticiones: catalogos.imparticiones.items,
          });
          this.cargando.set(false);
        },
        error: (error: unknown) => {
          this.error.set(mensajeApi(error, 'No se pudieron cargar los catálogos.'));
          this.cargando.set(false);
        },
      });

    this.filtros.valueChanges
      .pipe(debounceTime(200), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.pagina.set(1);
        this.recargar.next();
      });

    merge(timer(0, 30000), this.recargar)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        switchMap(() => {
          this.error.set('');
          this.cargando.set(true);
          return this.api.listarSesiones(this.filtrosActuales()).pipe(
            catchError((error: unknown) => {
              this.error.set(mensajeApi(error, 'No se pudo cargar el listado de sesiones.'));
              this.cargando.set(false);
              return of<Page<Sesion>>({ items: [], total: 0, page: this.pagina(), pageSize: this.pageSize });
            }),
          );
        }),
      )
      .subscribe((pagina) => {
        this.sesiones.set(pagina.items);
        this.pagina.set(pagina.page);
        this.total.set(pagina.total);
        this.cargando.set(false);
      });

    timer(0, 5000)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.verificarCaducidad());
  }

  horaTexto(): string {
    return formatearHora(this.ahoraMs());
  }

  claseEstado(estado: SesionEstado): string {
    return claseEstadoHelper(estado);
  }

  etiquetaEstado(estado: SesionEstado): string {
    return etiquetaEstadoHelper(estado);
  }

  aplicarFiltros(evento: Event): void {
    evento.preventDefault();
    this.pagina.set(1);
    this.recargar.next();
  }

  limpiarFiltros(): void {
    this.filtros.reset({ grupoId: null, profesorId: null, materiaId: null, fecha: '', estado: '' });
  }

  cambiarPagina(delta: number): void {
    this.pagina.update((valor) => Math.max(1, valor + delta));
    this.recargar.next();
  }

  verDetalle(id: number): void {
    void this.router.navigate(['/app/sesiones', id]);
  }

  pedirAccion(tipo: AccionSesion, id: number): void {
    if (!this.ocupado()) {
      this.accionPendiente.set({ tipo, id });
    }
  }

  cancelarAccion(): void {
    this.accionPendiente.set(null);
  }

  confirmarAccion(): void {
    const pendiente = this.accionPendiente();
    this.accionPendiente.set(null);
    if (!pendiente) {
      return;
    }
    this.ocupado.set(true);
    const peticion =
      pendiente.tipo === 'abrir' ? this.api.abrirSesion(pendiente.id) : this.api.cerrarSesion(pendiente.id);
    peticion.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.ocupado.set(false);
        this.notificacion.success(
          pendiente.tipo === 'abrir' ? 'La sesión se abrió correctamente.' : 'La sesión se cerró correctamente.',
        );
        this.recargar.next();
      },
      error: (error: unknown) => {
        this.ocupado.set(false);
        const mensaje = mensajeApi(
          error,
          pendiente.tipo === 'abrir' ? 'No se pudo abrir la sesión.' : 'No se pudo cerrar la sesión.',
        );
        this.error.set(mensaje);
        this.notificacion.error(mensaje);
      },
    });
  }

  private filtrosActuales(): SesionFiltros {
    const valores = this.filtros.getRawValue();
    return {
      grupoId: valores.grupoId ?? undefined,
      profesorId: valores.profesorId ?? undefined,
      materiaId: valores.materiaId ?? undefined,
      fecha: valores.fecha || undefined,
      estado: valores.estado || undefined,
      page: this.pagina(),
      pageSize: this.pageSize,
    };
  }

  private verificarCaducidad(): void {
    if (this.cierreAutomaticoEnCurso) {
      return;
    }
    const ahora = this.ahoraMs();
    const vencidas = this.sesiones().filter(
      (sesion) =>
        sesion.estado === 'ABIERTA' &&
        Number.isFinite(finSesion(sesion)) &&
        finSesion(sesion) <= ahora &&
        !this.cerradasPorCaducidad.has(sesion.id),
    );
    if (!vencidas.length) {
      return;
    }
    this.cierreAutomaticoEnCurso = true;
    vencidas.forEach((sesion) => this.cerradasPorCaducidad.add(sesion.id));
    from(vencidas)
      .pipe(concatMap((sesion) => this.api.cerrarSesion(sesion.id, true)), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        error: (error: unknown) => {
          this.cierreAutomaticoEnCurso = false;
          vencidas.forEach((sesion) => this.cerradasPorCaducidad.delete(sesion.id));
          this.error.set(mensajeApi(error, 'No se pudo aplicar el cierre automático.'));
        },
        complete: () => {
          this.cierreAutomaticoEnCurso = false;
          this.notificacion.info('Sesiones cerradas automáticamente al llegar la hora fin.');
          this.recargar.next();
        },
      });
  }
}
