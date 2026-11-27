import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Observable, throwError } from 'rxjs';
import { map, switchMap } from 'rxjs/operators';
import { TableColumn } from '../../core/models/api.models';
import { GrupoDetalle } from '../../core/models/domain.models';
import { LoaderComponent } from '../../shared/components/loader.component';
import { FilaCatalogo } from './catalogos.models';
import { CatalogosService } from './catalogos.service';
import { mensajeError } from './catalogos.util';
import { CatalogosTableComponent } from './components/catalogos-table.component';

@Component({
  selector: 'app-grupo-detalle',
  imports: [RouterLink, CatalogosTableComponent, LoaderComponent, MatButtonModule],
  template: `
    <div class="cabecera-detalle">
      <div>
        <h1>Detalle del grupo</h1>
        <p>Consulta las imparticiones y los alumnos inscritos en el grupo.</p>
      </div>
      <a mat-button routerLink="/app/catalogos">Volver a catálogos</a>
    </div>

    @if (cargando()) {
      <app-loader label="Cargando el detalle del grupo…" />
    }

    @if (error()) {
      <p class="notice notice--danger" role="alert">{{ error() }}</p>
    }

    @if (detalle(); as detalle) {
      <section class="card" aria-labelledby="titulo-grupo">
        <h2 id="titulo-grupo">{{ detalle.grupo.clave }} — {{ detalle.grupo.nombre }}</h2>
        <p>
          @if (detalle.grupo.activo) {
            <span class="badge badge--success">Activo</span>
          } @else {
            <span class="badge badge--warning">Inactivo</span>
          }
        </p>

        <h3>Profesores y materias</h3>
        <app-catalogos-table
          [columns]="columnasImparticiones"
          [rows]="filasVisiblesImparticiones()"
          [page]="paginaImparticiones()"
          [pageSize]="tamanoPagina"
          [total]="filasImparticiones().length"
          [sort]="ordenImparticiones()"
          [direccion]="direccionImparticiones()"
          ariaLabel="Profesores y materias del grupo"
          (pageChange)="paginaImparticiones.set($event)"
          (sortChange)="cambiarOrden('imparticiones', $event)"
        />

        <h3>Alumnos inscritos</h3>
        <app-catalogos-table
          [columns]="columnasAlumnos"
          [rows]="filasVisiblesAlumnos()"
          [page]="paginaAlumnos()"
          [pageSize]="tamanoPagina"
          [total]="filasAlumnos().length"
          [sort]="ordenAlumnos()"
          [direccion]="direccionAlumnos()"
          ariaLabel="Alumnos inscritos en el grupo"
          (pageChange)="paginaAlumnos.set($event)"
          (sortChange)="cambiarOrden('alumnos', $event)"
        />
      </section>
    }
  `,
  styles: [
    `
      .cabecera-detalle {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        padding: 1.25rem 1.5rem;
        margin-bottom: 1rem;
        border-radius: var(--radius);
        background: #1f3a5f;
        color: #ffffff;
      }
      .cabecera-detalle h1 { color: #ffffff; margin: 0; font-size: 24px; }
      .cabecera-detalle p { color: #dce7f4; margin: 0.25rem 0 0; }
      h3 { margin-top: 1.5rem; }
      .card > h2 { margin-top: 0; }
    `,
  ],
})
export class GrupoDetalleComponent implements OnInit {
  private readonly servicio = inject(CatalogosService);
  private readonly ruta = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  readonly detalle = signal<GrupoDetalle | null>(null);
  readonly cargando = signal(true);
  readonly error = signal('');

  readonly tamanoPagina = 10;
  readonly columnasImparticiones: TableColumn[] = [
    { key: 'profesor', header: 'Profesor' },
    { key: 'materia', header: 'Materia' },
  ];
  readonly columnasAlumnos: TableColumn[] = [
    { key: 'clave', header: 'Clave' },
    { key: 'nombre', header: 'Nombre' },
    { key: 'apellidos', header: 'Apellidos' },
    { key: 'acceso', header: 'Acceso' },
  ];

  readonly paginaImparticiones = signal(1);
  readonly ordenImparticiones = signal('profesor');
  readonly direccionImparticiones = signal<'asc' | 'desc'>('asc');
  readonly paginaAlumnos = signal(1);
  readonly ordenAlumnos = signal('clave');
  readonly direccionAlumnos = signal<'asc' | 'desc'>('asc');

  readonly filasImparticiones = computed<FilaCatalogo[]>(() =>
    (this.detalle()?.profesores ?? []).map((imparticion) => ({
      profesorId: imparticion.profesorId,
      materiaId: imparticion.materiaId,
      profesor: imparticion.profesorNombre,
      materia: imparticion.materiaNombre,
    })),
  );

  readonly filasAlumnos = computed<FilaCatalogo[]>(() =>
    (this.detalle()?.alumnos ?? []).map((alumno) => ({
      id: alumno.id,
      clave: alumno.clave,
      nombre: alumno.nombre,
      apellidos: alumno.apellidos,
      acceso: alumno.cuentaId === undefined ? 'Sin acceso' : 'Con acceso',
    })),
  );

  readonly filasVisiblesImparticiones = computed(() =>
    this.ordenarYPaginar(
      this.filasImparticiones(),
      this.ordenImparticiones(),
      this.direccionImparticiones(),
      this.paginaImparticiones(),
    ),
  );

  readonly filasVisiblesAlumnos = computed(() =>
    this.ordenarYPaginar(
      this.filasAlumnos(),
      this.ordenAlumnos(),
      this.direccionAlumnos(),
      this.paginaAlumnos(),
    ),
  );

  ngOnInit(): void {
    this.ruta.paramMap
      .pipe(
        map((parametros) => Number(parametros.get('id'))),
        switchMap((id) => this.obtenerDetalle(id)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (detalle) => {
          this.detalle.set(detalle);
          this.cargando.set(false);
        },
        error: (error: unknown) => {
          this.error.set(mensajeError(error, 'No se pudo cargar el detalle del grupo.'));
          this.cargando.set(false);
        },
      });
  }

  cambiarOrden(tabla: 'imparticiones' | 'alumnos', columna: string): void {
    if (tabla === 'imparticiones') {
      if (this.ordenImparticiones() === columna) {
        this.direccionImparticiones.update((direccion) => (direccion === 'asc' ? 'desc' : 'asc'));
      } else {
        this.ordenImparticiones.set(columna);
        this.direccionImparticiones.set('asc');
      }
      this.paginaImparticiones.set(1);
      return;
    }
    if (this.ordenAlumnos() === columna) {
      this.direccionAlumnos.update((direccion) => (direccion === 'asc' ? 'desc' : 'asc'));
    } else {
      this.ordenAlumnos.set(columna);
      this.direccionAlumnos.set('asc');
    }
    this.paginaAlumnos.set(1);
  }

  private obtenerDetalle(id: number): Observable<GrupoDetalle> {
    if (!Number.isInteger(id) || id <= 0) {
      return throwError(() => new Error('El identificador del grupo no es válido.'));
    }
    return this.servicio.detalleGrupo(id);
  }

  private ordenarYPaginar(
    filas: FilaCatalogo[],
    columna: string,
    direccion: 'asc' | 'desc',
    pagina: number,
  ): FilaCatalogo[] {
    const factor = direccion === 'asc' ? 1 : -1;
    const ordenadas = [...filas].sort(
      (a, b) => String(a[columna] ?? '').localeCompare(String(b[columna] ?? ''), 'es') * factor,
    );
    const inicio = (pagina - 1) * this.tamanoPagina;
    return ordenadas.slice(inicio, inicio + this.tamanoPagina);
  }
}
