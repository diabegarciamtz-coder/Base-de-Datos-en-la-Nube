import { DecimalPipe } from '@angular/common';
import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, forkJoin, map, of, switchMap } from 'rxjs';
import {
  ComentarioAnonimo,
  PromedioMateria,
  ReporteConfiguracion,
} from '../../core/models/domain.models';
import { LoaderComponent } from '../../shared/components/loader.component';
import { ComentariosPanelComponent } from './components/comentarios-panel.component';
import { descargarCsv, reporteACsv } from './csv.util';
import { ReportesService } from './reportes.service';

interface TarjetaResultado {
  promedio: PromedioMateria;
  comentarios: ComentarioAnonimo[];
}

@Component({
  selector: 'app-mis-resultados',
  imports: [DecimalPipe, LoaderComponent, ComentariosPanelComponent],
  template: `
    <section class="mr" aria-label="Mis resultados">
      <div class="page-header">
        <div>
          <h1>Mis resultados</h1>
          <p>Promedios generales y comentarios anónimos de tus materias.</p>
        </div>
        <div class="mr__acciones no-print">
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
        <p class="notice notice--info">
          Aviso de privacidad. Solo se publican resultados con al menos {{ minimo() }} encuestas.
          Los comentarios son anónimos y se muestran en orden aleatorio.
        </p>

        @if (tarjetas().length === 0) {
          <p class="empty-state">No hay resultados disponibles en este momento.</p>
        } @else {
          <div class="mr__lista">
            @for (tarjeta of tarjetas(); track tarjeta.promedio.sesionId) {
              <article class="card mr__tarjeta">
                <div class="mr__datos">
                  <h2 class="mr__materia">{{ tarjeta.promedio.materia }}</h2>
                  <p class="mr__meta">Grupo {{ tarjeta.promedio.grupo }} · {{ tarjeta.promedio.fechaSesion }}</p>
                </div>

                @if (suficiente(tarjeta.promedio)) {
                  <div class="mr__promedio">
                    <strong>{{ tarjeta.promedio.promedio | number: '1.1-1' }}</strong>
                    <span>de 10</span>
                    <p class="mr__encuestas">Basado en {{ tarjeta.promedio.encuestas }} encuestas</p>
                  </div>
                  <app-comentarios-panel [comentarios]="tarjeta.comentarios" />
                } @else {
                  <p class="notice notice--warning mr__insuficiente">
                    Aún no hay suficientes respuestas para mostrar resultados
                  </p>
                }
              </article>
            }
          </div>
        }
      }
    </section>
  `,
  styles: [
    `
      :host { display: block; }
      .mr { display: grid; gap: 1rem; }
      .mr__acciones { display: flex; flex-wrap: wrap; gap: 0.5rem; }
      .mr__lista { display: grid; gap: 1rem; }
      .mr__tarjeta { display: grid; grid-template-columns: 1fr auto; gap: 0.75rem 1.5rem; }
      .mr__materia { margin: 0 0 0.2rem; font-size: 18px; font-weight: 700; }
      .mr__meta { margin: 0; color: var(--text-muted); font-size: 14px; }
      .mr__promedio { display: grid; justify-items: end; align-content: start; }
      .mr__promedio strong { color: var(--primary); font-size: 48px; font-weight: 700; line-height: 1; }
      .mr__promedio span { color: var(--text-muted); font-size: 14px; }
      .mr__encuestas { margin: 0.35rem 0 0; color: var(--text-muted); font-size: 14px; }
      .mr__insuficiente { grid-column: 1 / -1; margin: 0; }
      app-comentarios-panel { grid-column: 1 / -1; border-top: 1px solid var(--border); padding-top: 0.9rem; }
      @media (max-width: 600px) {
        .mr__tarjeta { grid-template-columns: 1fr; }
        .mr__promedio { justify-items: start; }
      }
      @media print {
        @page { size: A4 portrait; margin: 12mm; }
        .mr { display: block; }
        .mr__tarjeta { padding: 0.5rem 0.6rem; break-inside: avoid; page-break-inside: avoid; }
        .mr__materia { font-size: 13px; }
        .mr__meta, .mr__encuestas { font-size: 10px; }
        .mr__promedio strong { font-size: 24px; }
      }
    `,
  ],
})
export class MisResultadosComponent implements OnInit {
  private readonly servicio = inject(ReportesService);
  private readonly destroyRef = inject(DestroyRef);

  readonly configuracion = signal<ReporteConfiguracion | null>(null);
  readonly tarjetas = signal<TarjetaResultado[]>([]);
  readonly cargando = signal(true);
  readonly error = signal('');

  readonly minimo = computed(() => this.configuracion()?.minimoEncuestas ?? 5);

  ngOnInit(): void {
    this.servicio
      .configuracion()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (configuracion) => {
          this.configuracion.set(configuracion);
          this.cargar();
        },
        error: () => {
          this.error.set('No se pudo cargar la configuración de resultados.');
          this.cargando.set(false);
        },
      });
  }

  suficiente(fila: PromedioMateria): boolean {
    return fila.encuestas >= this.minimo();
  }

  puedeExportar(): boolean {
    return this.tarjetas().some((tarjeta) => this.suficiente(tarjeta.promedio));
  }

  exportarPdf(): void {
    window.print();
  }

  exportarCsv(): void {
    const visibles = this.tarjetas().filter((tarjeta) => this.suficiente(tarjeta.promedio));
    if (visibles.length === 0) {
      return;
    }
    const contenido = reporteACsv({
      promedios: visibles.map((tarjeta) => tarjeta.promedio),
      porPregunta: [],
      comentarios: visibles.flatMap((tarjeta) => tarjeta.comentarios),
      comparativo: [],
    });
    descargarCsv(contenido, 'mis-resultados.csv');
  }

  private cargar(): void {
    this.cargando.set(true);
    this.servicio
      .resumenProfesor()
      .pipe(
        switchMap((filas) => {
          if (filas.length === 0) {
            return of<TarjetaResultado[]>([]);
          }
          return forkJoin(
            filas.map((fila) => {
              if (!this.suficiente(fila)) {
                return of<TarjetaResultado>({ promedio: fila, comentarios: [] });
              }
              return this.servicio.comentarios(fila.sesionId).pipe(
                map((comentarios) => ({ promedio: fila, comentarios })),
                catchError(() => of<TarjetaResultado>({ promedio: fila, comentarios: [] })),
              );
            }),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (tarjetas) => {
          this.tarjetas.set(tarjetas);
          this.cargando.set(false);
        },
        error: () => {
          this.error.set('No se pudieron cargar tus resultados.');
          this.cargando.set(false);
        },
      });
  }
}
