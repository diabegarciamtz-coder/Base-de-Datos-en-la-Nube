import { DecimalPipe } from '@angular/common';
import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, forkJoin, of } from 'rxjs';
import { CATALOGOS_API } from '../../core/api/api.tokens';
import { Page } from '../../core/models/api.models';
import {
  ComparativoPunto,
  DetalleReporte,
  Grupo,
  Materia,
  Profesor,
  PromedioMateria,
  ReporteConfiguracion,
  ReporteFiltros,
} from '../../core/models/domain.models';
import { LoaderComponent } from '../../shared/components/loader.component';
import { BarChartComponent } from './components/bar-chart.component';
import { ComentariosPanelComponent } from './components/comentarios-panel.component';
import { ComparativoComponent } from './components/comparativo.component';
import { ReporteTablaComponent } from './components/reporte-tabla.component';
import { mezclarComentarios } from './comentarios.util';
import { descargarCsv, reporteACsv } from './csv.util';
import { ReportesService } from './reportes.service';

@Component({
  selector: 'app-resultados-admin',
  imports: [
    DecimalPipe,
    LoaderComponent,
    ReporteTablaComponent,
    BarChartComponent,
    ComentariosPanelComponent,
    ComparativoComponent,
  ],
  template: `
    <section class="ra" aria-label="Resultados de evaluación docente">
      <div class="page-header">
        <div>
          <h1>Resultados de evaluación docente</h1>
          <p>Promedios por materia, detalle por pregunta y comentarios anónimos.</p>
        </div>
        <div class="ra__acciones no-print">
          <button type="button" class="btn btn--ghost" (click)="exportarPdf()">Exportar PDF</button>
          <button type="button" class="btn" (click)="exportarCsv()" [disabled]="!puedeExportar()">
            Exportar CSV
          </button>
        </div>
      </div>

      @if (cargando()) {
        <app-loader label="Cargando resultados…" />
      } @else if (error()) {
        <p class="notice notice--danger" role="alert">{{ error() }}</p>
      } @else {
        <section class="card ra__filtros no-print" aria-label="Filtros de resultados">
          <div class="toolbar">
            <div class="field">
              <label for="filtro-periodo">Periodo</label>
              <select id="filtro-periodo" [value]="periodo()" (change)="onPeriodo($event)">
                <option value="">Todos los periodos</option>
                @for (valor of periodos(); track valor) {
                  <option [value]="valor">{{ valor }}</option>
                }
              </select>
            </div>
            <div class="field">
              <label for="filtro-grupo">Grupo</label>
              <select id="filtro-grupo" [value]="grupoId()" (change)="onGrupo($event)">
                <option value="">Todos los grupos</option>
                @for (grupo of grupos(); track grupo.id) {
                  <option [value]="grupo.id">{{ grupo.clave }} · {{ grupo.nombre }}</option>
                }
              </select>
            </div>
            <div class="field">
              <label for="filtro-profesor">Profesor</label>
              <select id="filtro-profesor" [value]="profesorId()" (change)="onProfesor($event)">
                <option value="">Todos los profesores</option>
                @for (profesor of profesores(); track profesor.id) {
                  <option [value]="profesor.id">{{ profesor.nombre }} {{ profesor.apellidos }}</option>
                }
              </select>
            </div>
            <div class="field">
              <label for="filtro-materia">Materia</label>
              <select id="filtro-materia" [value]="materiaId()" (change)="onMateria($event)">
                <option value="">Todas las materias</option>
                @for (materia of materias(); track materia.id) {
                  <option [value]="materia.id">{{ materia.nombre }}</option>
                }
              </select>
            </div>
            <button type="button" class="btn btn--subtle" (click)="limpiar()">Limpiar filtros</button>
          </div>
        </section>

        <p class="notice notice--info">
          Aviso de privacidad. Solo se publican resultados con al menos {{ minimo() }} encuestas.
          Los comentarios son anónimos y se muestran en orden aleatorio.
        </p>

        <section class="card card--flush">
          <app-reporte-tabla
            [filas]="filas()"
            [minimo]="minimo()"
            (seleccionar)="seleccionar($event)"
          />
        </section>

        @if (seleccion(); as fila) {
          <section class="card ra__detalle" aria-label="Detalle del resultado seleccionado">
            <h2 class="ra__detalle-titulo">Detalle de {{ fila.materia }} · {{ fila.grupo }}</h2>
            <p class="ra__detalle-promedio">
              Promedio general: <strong>{{ fila.promedio | number: '1.1-1' }}</strong> de 10 ·
              Basado en {{ fila.encuestas }} encuestas
            </p>

            @if (!suficiente(fila)) {
              <p class="notice notice--warning">
                Aún no hay suficientes respuestas para mostrar resultados
              </p>
            } @else if (cargandoDetalle()) {
              <app-loader label="Cargando detalle…" />
            } @else if (detalle(); as datos) {
              <app-bar-chart [preguntas]="datos.porPregunta" [umbral]="umbralBajo()" />
              <app-comentarios-panel [comentarios]="datos.comentarios" />
            }
          </section>
        }

        <app-comparativo [puntos]="comparativo()" />
      }
    </section>
  `,
  styles: [
    `
      :host { display: block; }
      .ra { display: grid; gap: 1rem; }
      .ra__acciones { display: flex; flex-wrap: wrap; gap: 0.5rem; }
      .ra__filtros { padding: 1rem 1.25rem; }
      .ra__detalle { display: grid; gap: 0.75rem; }
      .ra__detalle-titulo { margin: 0; font-size: 18px; }
      .ra__detalle-promedio { margin: 0; color: var(--text-muted); font-size: 14px; }
      .ra__detalle-promedio strong { color: var(--primary); font-size: 20px; }
      @media print {
        @page { size: A4 portrait; margin: 12mm; }
        .ra { display: block; }
        .ra__detalle, app-comparativo { break-inside: avoid; page-break-inside: avoid; }
        .ra__detalle { padding: 0.4rem 0.5rem; }
        .ra__detalle-titulo { font-size: 12px; }
        .ra__detalle-promedio { font-size: 9px; }
      }
    `,
  ],
})
export class ResultadosAdminComponent implements OnInit {
  private readonly servicio = inject(ReportesService);
  private readonly catalogos = inject(CATALOGOS_API);
  private readonly destroyRef = inject(DestroyRef);

  readonly configuracion = signal<ReporteConfiguracion | null>(null);
  readonly catalogo = signal<PromedioMateria[]>([]);
  readonly filas = signal<PromedioMateria[]>([]);
  readonly grupos = signal<Grupo[]>([]);
  readonly profesores = signal<Profesor[]>([]);
  readonly materias = signal<Materia[]>([]);
  readonly comparativo = signal<ComparativoPunto[]>([]);
  readonly seleccion = signal<PromedioMateria | null>(null);
  readonly detalle = signal<DetalleReporte | null>(null);
  readonly cargando = signal(true);
  readonly cargandoDetalle = signal(false);
  readonly error = signal('');

  readonly periodo = signal('');
  readonly grupoId = signal('');
  readonly profesorId = signal('');
  readonly materiaId = signal('');

  readonly minimo = computed(() => this.configuracion()?.minimoEncuestas ?? 5);
  readonly umbralBajo = computed(() => this.configuracion()?.umbralBajo ?? 7);
  readonly periodos = computed(() =>
    [...new Set(this.catalogo().map((fila) => fila.fechaSesion.slice(0, 4)))].filter(Boolean).sort().reverse(),
  );

  ngOnInit(): void {
    forkJoin({
      configuracion: this.servicio.configuracion(),
      resumen: this.servicio.resumenGeneral(),
      grupos: this.catalogos.grupos({ pageSize: 500 }).pipe(
        catchError(() => of<Page<Grupo>>({ items: [], total: 0, page: 1, pageSize: 500 })),
      ),
      profesores: this.catalogos.profesores({ pageSize: 500 }).pipe(
        catchError(() => of<Page<Profesor>>({ items: [], total: 0, page: 1, pageSize: 500 })),
      ),
      materias: this.catalogos.materias({ pageSize: 500 }).pipe(
        catchError(() => of<Page<Materia>>({ items: [], total: 0, page: 1, pageSize: 500 })),
      ),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (resultado) => {
          this.configuracion.set(resultado.configuracion);
          this.catalogo.set(resultado.resumen);
          this.filas.set(resultado.resumen);
          this.grupos.set(resultado.grupos.items);
          this.profesores.set(resultado.profesores.items);
          this.materias.set(resultado.materias.items);
          this.cargarComparativo({});
          this.cargando.set(false);
        },
        error: () => {
          this.error.set('No se pudieron cargar los resultados.');
          this.cargando.set(false);
        },
      });
  }

  onPeriodo(event: Event): void {
    this.periodo.set(this.valorSelect(event));
    this.aplicar();
  }

  onGrupo(event: Event): void {
    this.grupoId.set(this.valorSelect(event));
    this.aplicar();
  }

  onProfesor(event: Event): void {
    this.profesorId.set(this.valorSelect(event));
    this.aplicar();
  }

  onMateria(event: Event): void {
    this.materiaId.set(this.valorSelect(event));
    this.aplicar();
  }

  limpiar(): void {
    this.periodo.set('');
    this.grupoId.set('');
    this.profesorId.set('');
    this.materiaId.set('');
    this.aplicar();
  }

  suficiente(fila: PromedioMateria): boolean {
    return fila.encuestas >= this.minimo();
  }

  puedeExportar(): boolean {
    return this.filas().length > 0;
  }

  seleccionar(fila: PromedioMateria): void {
    this.seleccion.set(fila);
    this.detalle.set(null);
    if (!this.suficiente(fila)) {
      return;
    }
    this.cargandoDetalle.set(true);
    this.servicio
      .detalle(fila.sesionId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (datos) => {
          this.detalle.set({ ...datos, comentarios: mezclarComentarios(datos.comentarios) });
          this.cargandoDetalle.set(false);
        },
        error: () => {
          this.cargandoDetalle.set(false);
        },
      });
  }

  exportarPdf(): void {
    window.print();
  }

  exportarCsv(): void {
    const fila = this.seleccion();
    const datos = this.detalle();
    const detalleVisible = !!fila && !!datos && this.suficiente(fila);
    const contenido = reporteACsv({
      promedios: this.filas().filter((item) => this.suficiente(item)),
      porPregunta: detalleVisible ? datos.porPregunta : [],
      comentarios: detalleVisible ? datos.comentarios : [],
      comparativo: this.comparativo(),
    });
    descargarCsv(contenido, 'resultados.csv');
  }

  private aplicar(): void {
    const filtros = this.filtrosActuales();
    this.seleccion.set(null);
    this.detalle.set(null);
    this.cargando.set(true);
    forkJoin({
      resumen: this.servicio.resumenGeneral(filtros),
      comparativo: this.servicio.comparativo(filtros),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (resultado) => {
          this.filas.set(resultado.resumen);
          this.comparativo.set(resultado.comparativo);
          this.cargando.set(false);
        },
        error: () => {
          this.error.set('No se pudieron aplicar los filtros.');
          this.cargando.set(false);
        },
      });
  }

  private cargarComparativo(filtros: ReporteFiltros): void {
    this.servicio
      .comparativo(filtros)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (puntos) => this.comparativo.set(puntos),
        error: () => this.comparativo.set([]),
      });
  }

  private filtrosActuales(): ReporteFiltros {
    return {
      periodo: this.periodo() || undefined,
      grupoId: this.grupoId() ? Number(this.grupoId()) : undefined,
      profesorId: this.profesorId() ? Number(this.profesorId()) : undefined,
      materiaId: this.materiaId() ? Number(this.materiaId()) : undefined,
    };
  }

  private valorSelect(event: Event): string {
    return (event.target as HTMLSelectElement).value;
  }
}
