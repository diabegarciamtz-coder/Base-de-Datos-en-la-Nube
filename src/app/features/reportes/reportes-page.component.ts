import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { OpcionSesionReporte, ReportesService } from '../../core/data/reportes.service';
import { CuestionariosService } from '../../core/data/cuestionarios.service';
import { Cuestionario } from '../../core/models/domain.models';
import {
  OpcionProfesor,
  ReporteAlumno,
  ReporteProfesor,
  SeccionReporte,
} from '../../core/models/domain.models';
import { NotificationService } from '../../core/services/notification.service';
import { LoaderComponent } from '../../shared/components/loader.component';

@Component({
  selector: 'app-reportes-page',
  imports: [FormsModule, LoaderComponent],
  template: `
    <header class="page-header no-print">
      <div>
        <h1>Resultados por profesor</h1>
        <p>Un documento por profesor con las calificaciones, promedios y comentarios de sus grupos.</p>
      </div>
    </header>

    <section class="card filtros no-print" aria-label="Filtros del reporte">
      <div class="field">
        <label for="reporte-profesor">Profesor</label>
        <select id="reporte-profesor" [ngModel]="profesorId()" (ngModelChange)="cambiarProfesor($event)">
          <option [ngValue]="0">Selecciona un profesor</option>
          @for (profesor of profesores(); track profesor.id_profesor) {
            <option [ngValue]="profesor.id_profesor">{{ profesor.profesor }}</option>
          }
        </select>
      </div>

      <div class="field">
        <label for="reporte-sesion">Sesión</label>
        <select id="reporte-sesion" [ngModel]="sesionId()" (ngModelChange)="sesionId.set($event)">
          <option [ngValue]="0">Todas las sesiones</option>
          @for (sesion of sesiones(); track sesion.id_sesion) {
            <option [ngValue]="sesion.id_sesion">
              {{ sesion.grupo }} · {{ sesion.materia }} · {{ fechaCorta(sesion.fecha) }}
            </option>
          }
        </select>
      </div>

      <div class="filtros__acciones">
        <button type="button" class="btn" (click)="generar()" [disabled]="profesorId() === 0 || generando()">
          {{ generando() ? 'Generando…' : 'Generar reporte' }}
        </button>
        <button type="button" class="btn btn--ghost" (click)="imprimir()" [disabled]="!reporte()">
          Imprimir / Guardar PDF
        </button>
      </div>
    </section>

    @if (error()) {
      <p class="notice notice--danger no-print" role="alert">{{ error() }}</p>
    }

    @if (generando()) {
      <app-loader label="Calculando resultados…" />
    }

    @if (reporte(); as datos) {
      <article class="reporte" aria-label="Reporte de evaluación docente">
        <header class="reporte__cabecera">
          <p class="reporte__institucion">Universidad del Norte de Guanajuato</p>
          <h2>Evaluación docente</h2>
          <p class="reporte__profesor">{{ datos.profesor || 'Sin resultados' }}</p>
          <p class="reporte__meta">
            {{ datos.secciones.length }} impartición(es) · {{ datos.totalEncuestas }} evaluación(es)
            @if (datos.promedioGeneral !== null) {
              · Promedio general {{ numero(datos.promedioGeneral) }}
            }
          </p>
        </header>

        @for (seccion of datos.secciones; track seccion.sesion.id_imparticion + '-' + seccion.sesion.id_sesion) {
          <section class="reporte__seccion">
            <header class="reporte__seccion-cabecera">
              <h3>{{ seccion.sesion.materia }}</h3>
              <p>
                Grupo {{ seccion.sesion.grupo }} · {{ fechaCorta(seccion.sesion.fecha) }} ·
                {{ seccion.sesion.encuestas }} evaluación(es)
                @if (seccion.sesion.promedio_general !== null) {
                  · Promedio {{ numero(seccion.sesion.promedio_general) }}
                }
              </p>
            </header>

            <div class="tabla-contenedor">
              <table class="data-table reporte__tabla">
                <caption class="sr-only">
                  Calificaciones por alumno de {{ seccion.sesion.materia }}, grupo {{ seccion.sesion.grupo }}
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Código</th>
                    @for (columna of columnas(seccion); track columna) {
                      <th scope="col" class="centro">P{{ columna }}</th>
                    }
                    <th scope="col" class="centro">Promedio</th>
                  </tr>
                </thead>
                <tbody>
                  @for (alumno of seccion.alumnos; track alumno.id_participacion) {
                    <tr>
                      <th scope="row">{{ alumno.codigo }}</th>
                      @for (columna of columnas(seccion); track columna) {
                        <td class="centro">{{ puntaje(alumno, columna) }}</td>
                      }
                      <td class="centro"><strong>{{ numero(alumno.promedio) }}</strong></td>
                    </tr>
                  } @empty {
                    <tr>
                      <td [attr.colspan]="columnas(seccion).length + 2" class="empty-state">
                        Sin evaluaciones enviadas en esta sesión.
                      </td>
                    </tr>
                  }
                </tbody>
                @if (seccion.preguntas.length) {
                  <tfoot>
                    <tr>
                      <th scope="row">Promedio por pregunta</th>
                      @for (columna of columnas(seccion); track columna) {
                        <td class="centro">{{ promedioPregunta(seccion, columna) }}</td>
                      }
                      <td class="centro"><strong>{{ numero(seccion.sesion.promedio_general) }}</strong></td>
                    </tr>
                  </tfoot>
                }
              </table>
            </div>

            <div class="reporte__comentarios">
              <h4>Comentarios</h4>
              @for (comentario of seccion.comentarios; track comentario.id_comentario) {
                <p class="comentario">{{ etiquetaComentario(comentario) }}</p>
              } @empty {
                <p class="comentario comentario--vacio">Sin comentarios.</p>
              }
            </div>
          </section>
        } @empty {
          <p class="empty-state">El profesor no tiene sesiones cerradas con evaluaciones.</p>
        }
      </article>
    }
  `,
  styles: [
    `
      .filtros { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 16px; margin-bottom: 20px; }
      .filtros .field { flex: 1 1 16rem; }
      .filtros__acciones { display: flex; gap: 12px; flex-wrap: wrap; }
      .reporte { background: #fff; border: 1px solid var(--border); border-radius: var(--radius); padding: 28px; }
      .reporte__cabecera { text-align: center; border-bottom: 2px solid var(--primary); padding-bottom: 16px; margin-bottom: 24px; }
      .reporte__institucion { margin: 0 0 4px; font-size: 13px; text-transform: uppercase; letter-spacing: 0.08em; color: var(--text-muted); }
      .reporte__cabecera h2 { margin: 0 0 6px; font-size: 24px; }
      .reporte__profesor { margin: 0 0 6px; font-size: 18px; font-weight: 700; }
      .reporte__meta { margin: 0; font-size: 14px; color: var(--text-muted); }
      .reporte__seccion { margin-bottom: 28px; break-inside: avoid-page; }
      .reporte__seccion-cabecera h3 { margin: 0 0 2px; font-size: 17px; }
      .reporte__seccion-cabecera p { margin: 0 0 10px; font-size: 13px; color: var(--text-muted); }
      .tabla-contenedor { overflow-x: auto; border: 1px solid var(--border); border-radius: 8px; }
      .reporte__tabla { font-size: 12px; }
      .reporte__tabla th, .reporte__tabla td { padding: 5px 8px; }
      .reporte__tabla tfoot th, .reporte__tabla tfoot td { background: var(--surface-alt); font-weight: 700; }
      .centro { text-align: center !important; }
      .reporte__comentarios { margin-top: 12px; }
      .reporte__comentarios h4 { margin: 0 0 6px; font-size: 13px; text-transform: uppercase; letter-spacing: 0.05em; color: var(--text-muted); }
      .comentario { margin: 0 0 4px; font-size: 13px; }
      .comentario--vacio { color: var(--text-muted); font-style: italic; }
      .sr-only {
        position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px;
        overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0;
      }
      @media (max-width: 700px) {
        .reporte { padding: 16px; }
        .filtros { flex-direction: column; align-items: stretch; }
      }
      @media print {
        .reporte { border: 0; padding: 0; }
        .reporte__seccion { page-break-inside: avoid; }
        .tabla-contenedor { overflow: visible; }
      }
    `,
  ],
})
export class ReportesPageComponent implements OnInit {
  private readonly servicio = inject(ReportesService);
  private readonly cuestionariosSrv = inject(CuestionariosService);
  private readonly notifications = inject(NotificationService);

  readonly profesores = signal<OpcionProfesor[]>([]);
  readonly sesiones = signal<OpcionSesionReporte[]>([]);

  readonly profesorId = signal(0);
  readonly sesionId = signal(0);
  readonly cuestionarioId = signal(0);
  readonly cuestionarios = signal<Cuestionario[]>([]);
  readonly reporte = signal<ReporteProfesor | null>(null);
  readonly generando = signal(false);
  readonly error = signal('');

  readonly hayProfesores = computed(() => this.profesores().length > 0);

  ngOnInit(): void {
    void this.cargarProfesores();
    void this.cargarCuestionarios();
  }

  private async cargarCuestionarios(): Promise<void> {
    try { this.cuestionarios.set(await this.cuestionariosSrv.listar()); } catch { /* opcional */ }
  }

  private async cargarProfesores(): Promise<void> {
    try {
      this.profesores.set(await this.servicio.profesores());
      if (!this.hayProfesores()) {
        this.error.set('Todavía no hay sesiones con evaluaciones enviadas.');
      }
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'No fue posible cargar los profesores.');
    }
  }

  async cambiarProfesor(id: number): Promise<void> {
    this.profesorId.set(id);
    this.sesionId.set(0);
    this.reporte.set(null);
    this.sesiones.set([]);
    if (id === 0) {
      return;
    }
    try {
      this.sesiones.set(await this.servicio.sesiones(id));
    } catch (error) {
      this.notifications.error(error instanceof Error ? error.message : 'No fue posible cargar las sesiones.');
    }
  }

  async generar(): Promise<void> {
    const idProfesor = this.profesorId();
    if (!idProfesor) {
      return;
    }
    const idSesion = this.sesionId();
    this.generando.set(true);
    this.error.set('');
    try {
      const datos = await this.servicio.generar({
        idProfesor,
        idSesion: idSesion || undefined,
        idCuestionario: this.cuestionarioId() || undefined,
      });
      this.reporte.set(datos);
      if (datos.secciones.length === 0) {
        this.notifications.info('El profesor no tiene evaluaciones registradas con ese filtro.');
      }
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'No fue posible generar el reporte.');
    } finally {
      this.generando.set(false);
    }
  }

  imprimir(): void {
    window.print();
  }

  columnas(seccion: SeccionReporte): number[] {
    const numeros = new Set<number>();
    for (const alumno of seccion.alumnos) {
      for (const clave of Object.keys(alumno.puntajes)) {
        const numero = Number(clave);
        if (Number.isInteger(numero)) {
          numeros.add(numero);
        }
      }
    }
    if (numeros.size === 0) {
      for (const pregunta of seccion.preguntas) {
        numeros.add(pregunta.numero);
      }
    }
    return [...numeros].sort((a, b) => a - b);
  }

  puntaje(alumno: ReporteAlumno, numeroPregunta: number): string {
    const valor = (alumno.puntajes as Record<string, number | undefined>)[numeroPregunta.toString()];
    return valor === undefined || valor === null ? '—' : String(valor);
  }

  promedioPregunta(seccion: SeccionReporte, numeroPregunta: number): string {
    const fila = seccion.preguntas.find((pregunta) => pregunta.numero === numeroPregunta);
    return fila ? this.numero(fila.promedio) : '—';
  }

  numero(valor: number | null | undefined): string {
    if (valor === null || valor === undefined || !Number.isFinite(Number(valor))) {
      return '—';
    }
    return Number(valor).toFixed(2);
  }

  fechaCorta(valor: string): string {
    const fecha = new Date(`${valor}T12:00:00`);
    if (Number.isNaN(fecha.getTime())) {
      return valor;
    }
    return fecha.toLocaleDateString('es-MX', { day: '2-digit', month: '2-digit', year: 'numeric' });
  }

  etiquetaComentario(comentario: { codigo: string; texto: string }): string {
    return `${comentario.codigo}: ${comentario.texto}`;
  }

  promedioAlumno(alumno: ReporteAlumno): string {
    return this.numero(alumno.promedio);
  }
}
