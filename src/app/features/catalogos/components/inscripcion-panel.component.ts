import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxChange, MatCheckboxModule } from '@angular/material/checkbox';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { PageQuery, SelectOption, TableColumn } from '../../../core/models/api.models';
import { Alumno, GrupoDetalle } from '../../../core/models/domain.models';
import { NotificationService } from '../../../core/services/notification.service';
import { LoaderComponent } from '../../../shared/components/loader.component';
import { AccionTabla, DatosConfirmacion, FilaCatalogo } from '../catalogos.models';
import { CatalogosService } from '../catalogos.service';
import { mensajeError } from '../catalogos.util';
import { CatalogosTableComponent } from './catalogos-table.component';
import { ConfirmacionDialogComponent } from './confirmacion-dialog.component';

@Component({
  selector: 'app-inscripcion-panel',
  imports: [
    ReactiveFormsModule,
    CatalogosTableComponent,
    LoaderComponent,
    MatButtonModule,
    MatCheckboxModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
  ],
  template: `
    <section class="card" aria-labelledby="titulo-inscripcion">
      <h2 id="titulo-inscripcion">Inscripción de alumnos</h2>
      <p class="field-hint">Selecciona un grupo y uno o varios alumnos para inscribirlos.</p>

      <div class="grid grid--2">
        <div class="columna">
          <mat-form-field appearance="outline">
            <mat-label>Buscar grupo</mat-label>
            <input matInput type="search" [formControl]="busquedaGrupos" placeholder="Clave o nombre del grupo" />
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Grupo</mat-label>
            <mat-select
              [value]="grupoId() ?? null"
              (selectionChange)="seleccionarGrupo($event.value)"
              aria-label="Grupo para inscribir"
            >
              @for (grupo of grupos(); track grupo.value) {
                <mat-option [value]="grupo.value">{{ grupo.label }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
        </div>

        <div class="columna">
          <mat-form-field appearance="outline">
            <mat-label>Buscar alumnos</mat-label>
            <input matInput type="search" [formControl]="busquedaAlumnos" placeholder="Clave, nombre o apellidos" />
          </mat-form-field>
          <div class="lista-alumnos" role="group" aria-label="Alumnos disponibles para inscribir">
            @for (alumno of alumnosDisponibles(); track alumno.id) {
              <div class="opcion-alumno">
                <mat-checkbox
                  [checked]="seleccion().includes(alumno.id)"
                  (change)="alternar(alumno.id, $event)"
                  [attr.aria-label]="'Inscribir a ' + alumno.nombre + ' ' + alumno.apellidos"
                />
                <span>{{ alumno.nombre }} {{ alumno.apellidos }} · {{ alumno.clave }}</span>
              </div>
            } @empty {
              <p class="vacio">No hay alumnos disponibles con ese criterio.</p>
            }
          </div>
          <button
            mat-flat-button
            color="primary"
            type="button"
            class="boton-inscribir"
            [disabled]="!grupoId() || !seleccion().length || guardando()"
            (click)="inscribir()"
          >
            Inscribir alumnos seleccionados
          </button>
        </div>
      </div>

      <h3>Alumnos inscritos</h3>
      @if (cargandoInscritos()) {
        <app-loader label="Cargando inscripciones…" />
      } @else {
        <app-catalogos-table
          [columns]="columnas"
          [rows]="filasVisibles()"
          [page]="pagina()"
          [pageSize]="tamanoPagina"
          [total]="totalInscritos()"
          [sort]="orden()"
          [direccion]="direccion()"
          [actions]="acciones"
          ariaLabel="Alumnos inscritos en el grupo"
          (pageChange)="pagina.set($event)"
          (sortChange)="cambiarOrden($event)"
          (rowAction)="onAccion($event)"
        />
      }
    </section>
  `,
  styles: [
    `
      .columna { display: grid; gap: 0.25rem; align-content: start; }
      mat-form-field { width: 100%; }
      .lista-alumnos { max-height: 17rem; overflow-y: auto; border: 1px solid var(--border); border-radius: var(--radius-sm); padding: 0.5rem; background: var(--surface); }
      .opcion-alumno { display: flex; align-items: center; gap: 0.5rem; min-height: 44px; font-size: 14px; cursor: pointer; }
      .vacio { margin: 0; padding: 1rem; color: var(--text-muted); text-align: center; }
      .boton-inscribir { margin-top: 0.75rem; justify-self: start; }
      h3 { margin-top: 1.5rem; }
    `,
  ],
})
export class InscripcionPanelComponent implements OnInit {
  private readonly servicio = inject(CatalogosService);
  private readonly notificaciones = inject(NotificationService);
  private readonly dialog = inject(MatDialog);
  private readonly destroyRef = inject(DestroyRef);

  readonly columnas: TableColumn[] = [
    { key: 'clave', header: 'Clave' },
    { key: 'nombre', header: 'Nombre' },
    { key: 'apellidos', header: 'Apellidos' },
    { key: 'acceso', header: 'Acceso' },
  ];
  readonly acciones: AccionTabla[] = [{ action: 'baja', label: 'Dar de baja', danger: true }];
  readonly tamanoPagina = 10;

  readonly busquedaGrupos = new FormControl('', { nonNullable: true });
  readonly busquedaAlumnos = new FormControl('', { nonNullable: true });

  readonly grupos = signal<SelectOption[]>([]);
  readonly alumnos = signal<Alumno[]>([]);
  readonly detalle = signal<GrupoDetalle | null>(null);
  readonly grupoId = signal<number | null>(null);
  readonly seleccion = signal<number[]>([]);
  readonly pagina = signal(1);
  readonly orden = signal('clave');
  readonly direccion = signal<'asc' | 'desc'>('asc');
  readonly cargandoInscritos = signal(false);
  readonly guardando = signal(false);

  readonly inscritosIds = computed(() => this.detalle()?.alumnos.map((alumno) => alumno.id) ?? []);

  readonly alumnosDisponibles = computed(() => {
    const inscritos = new Set(this.inscritosIds());
    return this.alumnos().filter((alumno) => !inscritos.has(alumno.id));
  });

  readonly filasInscritos = computed<FilaCatalogo[]>(() =>
    (this.detalle()?.alumnos ?? []).map((alumno) => ({
      id: alumno.id,
      clave: alumno.clave,
      nombre: alumno.nombre,
      apellidos: alumno.apellidos,
      acceso: alumno.cuentaId ? 'Con acceso' : 'Sin acceso',
    })),
  );

  readonly totalInscritos = computed(() => this.filasInscritos().length);

  readonly filasVisibles = computed(() => {
    const clave = this.orden();
    const factor = this.direccion() === 'asc' ? 1 : -1;
    const ordenadas = [...this.filasInscritos()].sort(
      (a, b) => String(a[clave] ?? '').localeCompare(String(b[clave] ?? ''), 'es') * factor,
    );
    const inicio = (this.pagina() - 1) * this.tamanoPagina;
    return ordenadas.slice(inicio, inicio + this.tamanoPagina);
  });

  ngOnInit(): void {
    this.cargarGrupos('');
    this.cargarAlumnos('');
    this.busquedaGrupos.valueChanges
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe((termino) => this.cargarGrupos(termino));
    this.busquedaAlumnos.valueChanges
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe((termino) => this.cargarAlumnos(termino));
  }

  seleccionarGrupo(valor: number | null): void {
    const id = typeof valor === 'number' && Number.isInteger(valor) ? valor : null;
    this.grupoId.set(id);
    this.seleccion.set([]);
    this.pagina.set(1);
    this.cargarInscritos();
  }

  alternar(id: number, evento: MatCheckboxChange): void {
    this.seleccion.update((actual) =>
      evento.checked ? [...new Set([...actual, id])] : actual.filter((alumnoId) => alumnoId !== id),
    );
  }

  cambiarOrden(columna: string): void {
    if (this.orden() === columna) {
      this.direccion.update((direccion) => (direccion === 'asc' ? 'desc' : 'asc'));
    } else {
      this.orden.set(columna);
      this.direccion.set('asc');
    }
    this.pagina.set(1);
  }

  inscribir(): void {
    const grupoId = this.grupoId();
    const alumnoIds = this.seleccion();
    if (grupoId === null || !alumnoIds.length) {
      this.notificaciones.warning('Selecciona un grupo y al menos un alumno.');
      return;
    }
    this.guardando.set(true);
    this.servicio.inscribirAlumnos(grupoId, alumnoIds).subscribe({
      next: () => {
        this.guardando.set(false);
        this.notificaciones.success('Los alumnos se inscribieron correctamente.');
        this.seleccion.set([]);
        this.cargarInscritos();
      },
      error: (error: unknown) => {
        this.guardando.set(false);
        this.notificaciones.error(mensajeError(error, 'No se pudo completar la inscripción.'));
      },
    });
  }

  onAccion(evento: { action: string; row: FilaCatalogo }): void {
    if (evento.action !== 'baja') {
      return;
    }
    const grupoId = this.grupoId();
    const alumnoId = Number(evento.row['id']);
    if (grupoId === null || !Number.isInteger(alumnoId)) {
      return;
    }
    const nombre = String(evento.row['nombre'] ?? 'el alumno');
    this.dialog
      .open<ConfirmacionDialogComponent, DatosConfirmacion, boolean>(
        ConfirmacionDialogComponent,
        {
          data: {
            titulo: 'Confirmar baja de inscripción',
            mensaje: `¿Deseas dar de baja la inscripción de ${nombre} en este grupo?`,
            advertencia: 'Si el alumno tiene sesiones asociadas, podría perder acceso a sus encuestas.',
            etiquetaConfirmar: 'Dar de baja',
            peligro: true,
          },
        },
      )
      .afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((confirmado) => {
        if (!confirmado) {
          return;
        }
        this.servicio.desinscribirAlumnos(grupoId, [alumnoId]).subscribe({
          next: () => {
            this.notificaciones.success('La inscripción se dio de baja correctamente.');
            this.cargarInscritos();
          },
          error: (error: unknown) =>
            this.notificaciones.error(mensajeError(error, 'No se pudo dar de baja la inscripción.')),
        });
      });
  }

  private cargarGrupos(termino: string): void {
    const query: PageQuery = { busqueda: termino || undefined, page: 1, pageSize: 50, orden: 'clave' };
    this.servicio.grupos(query).subscribe({
      next: (pagina) =>
        this.grupos.set(
          pagina.items.map((grupo) => ({ value: grupo.id, label: `${grupo.clave} — ${grupo.nombre}` })),
        ),
      error: (error: unknown) =>
        this.notificaciones.error(mensajeError(error, 'No se pudieron cargar los grupos.')),
    });
  }

  private cargarAlumnos(termino: string): void {
    const query: PageQuery = { busqueda: termino || undefined, page: 1, pageSize: 50, orden: 'clave' };
    this.servicio.alumnos(query).subscribe({
      next: (pagina) => this.alumnos.set(pagina.items),
      error: (error: unknown) =>
        this.notificaciones.error(mensajeError(error, 'No se pudieron cargar los alumnos.')),
    });
  }

  private cargarInscritos(): void {
    const grupoId = this.grupoId();
    if (grupoId === null) {
      this.detalle.set(null);
      return;
    }
    this.cargandoInscritos.set(true);
    this.servicio.detalleGrupo(grupoId).subscribe({
      next: (detalle) => {
        this.detalle.set(detalle);
        this.cargandoInscritos.set(false);
      },
      error: (error: unknown) => {
        this.detalle.set(null);
        this.cargandoInscritos.set(false);
        this.notificaciones.error(mensajeError(error, 'No se pudo cargar el detalle del grupo.'));
      },
    });
  }
}
