import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { CatalogosService } from '../../core/data/catalogos.service';
import {
  Grupo,
  ImparticionDetalle,
  Materia,
  Profesor,
} from '../../core/models/domain.models';
import { NotificationService } from '../../core/services/notification.service';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';
import { LoaderComponent } from '../../shared/components/loader.component';

type Seccion = 'materias' | 'profesores' | 'grupos' | 'imparticiones';

@Component({
  selector: 'app-catalogos-page',
  imports: [ReactiveFormsModule, FormsModule, LoaderComponent, ConfirmDialogComponent],
  template: `
    <header class="page-header">
      <div>
        <h1>Catálogos</h1>
        <p>Materias, profesores, grupos y la asignación de profesores por grupo.</p>
      </div>
      <button type="button" class="btn btn--ghost" (click)="cargar()" [disabled]="cargando()">
        Actualizar
      </button>
    </header>

    <nav class="tabs" aria-label="Secciones de catálogos">
      @for (tab of tabs; track tab.id) {
        <button
          type="button"
          class="tab"
          [class.tab--active]="seccion() === tab.id"
          [attr.aria-current]="seccion() === tab.id ? 'page' : null"
          (click)="seccion.set(tab.id)"
        >
          {{ tab.label }}
        </button>
      }
    </nav>

    @if (error()) {
      <p class="notice notice--danger" role="alert">{{ error() }}</p>
    }

    @if (cargando()) {
      <app-loader label="Cargando catálogos…" />
    } @else {
      @switch (seccion()) {
        @case ('materias') {
          <section class="card panel">
            <h2>{{ materiaId() ? 'Editar materia' : 'Nueva materia' }}</h2>
            <form [formGroup]="materiaForm" (ngSubmit)="guardarMateria()" class="fila-form" novalidate>
              <div class="field">
                <label for="materia-nombre">Nombre de la materia</label>
                <input id="materia-nombre" formControlName="nombre" maxlength="120" />
              </div>
              <button type="submit" class="btn" [disabled]="guardando()">
                {{ materiaId() ? 'Guardar cambios' : 'Agregar materia' }}
              </button>
              @if (materiaId()) {
                <button type="button" class="btn btn--ghost" (click)="cancelarMateria()">Cancelar</button>
              }
            </form>
          </section>

          <section class="card card--flush">
            <table class="data-table">
              <caption class="sr-only">Materias registradas</caption>
              <thead>
                <tr><th>Materia</th><th>Estado</th><th class="acciones">Acciones</th></tr>
              </thead>
              <tbody>
                @for (materia of materias(); track materia.id_materia) {
                  <tr>
                    <td>{{ materia.nombre }}</td>
                    <td>
                      <span class="badge" [class.badge--success]="materia.activo" [class.badge--danger]="!materia.activo">
                        {{ materia.activo ? 'Activa' : 'Inactiva' }}
                      </span>
                    </td>
                    <td class="acciones">
                      <button type="button" class="btn btn--ghost btn--sm" (click)="editarMateria(materia)">Editar</button>
                      <button type="button" class="btn btn--ghost btn--sm" (click)="alternarMateria(materia)">
                        {{ materia.activo ? 'Desactivar' : 'Activar' }}
                      </button>
                    </td>
                  </tr>
                } @empty {
                  <tr><td colspan="3" class="empty-state">No hay materias registradas.</td></tr>
                }
              </tbody>
            </table>
          </section>
        }

        @case ('profesores') {
          <section class="card panel">
            <h2>{{ profesorId() ? 'Editar profesor' : 'Nuevo profesor' }}</h2>
            <form [formGroup]="profesorForm" (ngSubmit)="guardarProfesor()" class="fila-form" novalidate>
              <div class="field">
                <label for="profesor-nombre">Nombre(s)</label>
                <input id="profesor-nombre" formControlName="nombre" maxlength="80" />
              </div>
              <div class="field">
                <label for="profesor-apellidos">Apellidos</label>
                <input id="profesor-apellidos" formControlName="apellidos" maxlength="120" />
              </div>
              <button type="submit" class="btn" [disabled]="guardando()">
                {{ profesorId() ? 'Guardar cambios' : 'Agregar profesor' }}
              </button>
              @if (profesorId()) {
                <button type="button" class="btn btn--ghost" (click)="cancelarProfesor()">Cancelar</button>
              }
            </form>
          </section>

          <section class="card card--flush">
            <table class="data-table">
              <caption class="sr-only">Profesores registrados</caption>
              <thead>
                <tr><th>Profesor</th><th>Estado</th><th class="acciones">Acciones</th></tr>
              </thead>
              <tbody>
                @for (profesor of profesores(); track profesor.id_profesor) {
                  <tr>
                    <td>{{ profesor.nombre }} {{ profesor.apellidos }}</td>
                    <td>
                      <span class="badge" [class.badge--success]="profesor.activo" [class.badge--danger]="!profesor.activo">
                        {{ profesor.activo ? 'Activo' : 'Inactivo' }}
                      </span>
                    </td>
                    <td class="acciones">
                      <button type="button" class="btn btn--ghost btn--sm" (click)="editarProfesor(profesor)">Editar</button>
                      <button type="button" class="btn btn--ghost btn--sm" (click)="alternarProfesor(profesor)">
                        {{ profesor.activo ? 'Desactivar' : 'Activar' }}
                      </button>
                    </td>
                  </tr>
                } @empty {
                  <tr><td colspan="3" class="empty-state">No hay profesores registrados.</td></tr>
                }
              </tbody>
            </table>
          </section>
        }

        @case ('grupos') {
          <section class="card panel">
            <h2>{{ grupoId() ? 'Editar grupo' : 'Nuevo grupo' }}</h2>
            <form [formGroup]="grupoForm" (ngSubmit)="guardarGrupo()" class="fila-form" novalidate>
              <div class="field">
                <label for="grupo-clave">Clave del grupo</label>
                <input id="grupo-clave" formControlName="clave" maxlength="20" autocapitalize="characters" />
                <p class="field-hint">Es la clave que escribirán los alumnos. Ej. GTI171.</p>
              </div>
              <div class="field field--corto">
                <label for="grupo-alumnos">Número de alumnos</label>
                <input id="grupo-alumnos" type="number" min="0" formControlName="num_alumnos" />
              </div>
              <button type="submit" class="btn" [disabled]="guardando()">
                {{ grupoId() ? 'Guardar cambios' : 'Agregar grupo' }}
              </button>
              @if (grupoId()) {
                <button type="button" class="btn btn--ghost" (click)="cancelarGrupo()">Cancelar</button>
              }
            </form>
          </section>

          <section class="card card--flush">
            <table class="data-table">
              <caption class="sr-only">Grupos registrados</caption>
              <thead>
                <tr><th>Grupo</th><th>Alumnos</th><th>Estado</th><th class="acciones">Acciones</th></tr>
              </thead>
              <tbody>
                @for (grupo of grupos(); track grupo.id_grupo) {
                  <tr>
                    <td>{{ grupo.clave }}</td>
                    <td>{{ grupo.num_alumnos }}</td>
                    <td>
                      <span class="badge" [class.badge--success]="grupo.activo" [class.badge--danger]="!grupo.activo">
                        {{ grupo.activo ? 'Activo' : 'Inactivo' }}
                      </span>
                    </td>
                    <td class="acciones">
                      <button type="button" class="btn btn--ghost btn--sm" (click)="editarGrupo(grupo)">Editar</button>
                      <button type="button" class="btn btn--ghost btn--sm" (click)="alternarGrupo(grupo)">
                        {{ grupo.activo ? 'Desactivar' : 'Activar' }}
                      </button>
                    </td>
                  </tr>
                } @empty {
                  <tr><td colspan="4" class="empty-state">No hay grupos registrados.</td></tr>
                }
              </tbody>
            </table>
          </section>
        }

        @case ('imparticiones') {
          <section class="card panel">
            <h2>Asignar profesor a grupo y materia</h2>
            <form [formGroup]="imparticionForm" (ngSubmit)="crearImparticion()" class="fila-form" novalidate>
              <div class="field">
                <label for="imp-grupo">Grupo</label>
                <select id="imp-grupo" formControlName="id_grupo">
                  <option [ngValue]="0">Selecciona un grupo</option>
                  @for (grupo of gruposActivos(); track grupo.id_grupo) {
                    <option [ngValue]="grupo.id_grupo">{{ grupo.clave }}</option>
                  }
                </select>
              </div>
              <div class="field">
                <label for="imp-profesor">Profesor</label>
                <select id="imp-profesor" formControlName="id_profesor">
                  <option [ngValue]="0">Selecciona un profesor</option>
                  @for (profesor of profesoresActivos(); track profesor.id_profesor) {
                    <option [ngValue]="profesor.id_profesor">{{ profesor.nombre }} {{ profesor.apellidos }}</option>
                  }
                </select>
              </div>
              <div class="field">
                <label for="imp-materia">Materia</label>
                <select id="imp-materia" formControlName="id_materia">
                  <option [ngValue]="0">Selecciona una materia</option>
                  @for (materia of materiasActivas(); track materia.id_materia) {
                    <option [ngValue]="materia.id_materia">{{ materia.nombre }}</option>
                  }
                </select>
              </div>
              <button type="submit" class="btn" [disabled]="guardando()">Asignar</button>
            </form>
          </section>

          <section class="card card--flush">
            <div class="filtro">
              <div class="field">
                <label for="filtro-grupo">Filtrar por grupo</label>
                <select id="filtro-grupo" [ngModel]="filtroGrupo()" (ngModelChange)="filtroGrupo.set($event)">
                  <option [ngValue]="0">Todos los grupos</option>
                  @for (grupo of grupos(); track grupo.id_grupo) {
                    <option [ngValue]="grupo.id_grupo">{{ grupo.clave }}</option>
                  }
                </select>
              </div>
            </div>
            <table class="data-table">
              <caption class="sr-only">Profesores asignados por grupo</caption>
              <thead>
                <tr><th>Grupo</th><th>Profesor</th><th>Materia</th><th>Estado</th><th class="acciones">Acciones</th></tr>
              </thead>
              <tbody>
                @for (imparticion of imparticionesFiltradas(); track imparticion.id_imparticion) {
                  <tr>
                    <td>{{ imparticion.grupo }}</td>
                    <td>{{ imparticion.profesor }}</td>
                    <td>{{ imparticion.materia }}</td>
                    <td>
                      <span class="badge" [class.badge--success]="imparticion.activo" [class.badge--danger]="!imparticion.activo">
                        {{ imparticion.activo ? 'Activa' : 'Inactiva' }}
                      </span>
                    </td>
                    <td class="acciones">
                      <button type="button" class="btn btn--ghost btn--sm" (click)="abrirReasignar(imparticion)">Reasignar</button>
                      <button type="button" class="btn btn--danger btn--sm" (click)="abrirEliminar(imparticion)">Eliminar</button>
                      <button type="button" class="btn btn--ghost btn--sm" (click)="alternarImparticion(imparticion)">
                        {{ imparticion.activo ? 'Desactivar' : 'Activar' }}
                      </button>
                    </td>
                  </tr>
                } @empty {
                  <tr><td colspan="5" class="empty-state">No hay asignaciones para mostrar.</td></tr>
                }
              </tbody>
            </table>
          </section>

          @if (asignacionEliminar(); as asignacion) {
            <app-confirm-dialog
              [visible]="true"
              title="Eliminar asignación"
              [message]="'¿Eliminar la asignación de ' + asignacion.profesor + ' en ' + asignacion.materia + ' para el grupo ' + asignacion.grupo + '?'"
              confirmLabel="Eliminar"
              id="eliminar-asignacion"
              (confirmed)="eliminarAsignacion(asignacion)"
              (cancelled)="cerrarEliminar()"
            />
          }

          @if (mostrarReasignar(); as asignacion) {
            <div class="dialog-backdrop" (click)="cerrarReasignar()" (keydown.enter)="cerrarReasignar()" tabindex="0">
              <section class="dialog" role="dialog" aria-modal="true" (click)="$event.stopPropagation()" (keydown.enter)="$event.stopPropagation()">
                <h2>Reasignar profesor</h2>
                <p>Corrige la asignación: elige el grupo, profesor y materia correctos.</p>
                <form [formGroup]="reasignarForm" (ngSubmit)="guardarReasignacion()" class="fila-form" novalidate>
                  <div class="field">
                    <label for="reas-grupo">Grupo</label>
                    <select id="reas-grupo" formControlName="id_grupo">
                      <option [ngValue]="0">Selecciona un grupo</option>
                      @for (grupo of grupos(); track grupo.id_grupo) {
                        <option [ngValue]="grupo.id_grupo">{{ grupo.clave }}</option>
                      }
                    </select>
                  </div>
                  <div class="field">
                    <label for="reas-profesor">Profesor</label>
                    <select id="reas-profesor" formControlName="id_profesor">
                      <option [ngValue]="0">Selecciona un profesor</option>
                      @for (profesor of profesores(); track profesor.id_profesor) {
                        <option [ngValue]="profesor.id_profesor">{{ profesor.nombre }} {{ profesor.apellidos }}</option>
                      }
                    </select>
                  </div>
                  <div class="field">
                    <label for="reas-materia">Materia</label>
                    <select id="reas-materia" formControlName="id_materia">
                      <option [ngValue]="0">Selecciona una materia</option>
                      @for (materia of materias(); track materia.id_materia) {
                        <option [ngValue]="materia.id_materia">{{ materia.nombre }}</option>
                      }
                    </select>
                  </div>
                  <button type="submit" class="btn" [disabled]="guardandoReasignar()">Guardar reasignación</button>
                  <button type="button" class="btn btn--ghost" (click)="cerrarReasignar()">Cancelar</button>
                </form>
              </section>
            </div>
          }
        }
      }
    }
  `,
  styles: [
    `
      .panel { margin-bottom: 1rem; }
      .fila-form { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 12px; }
      .fila-form .field { flex: 1 1 14rem; }
      .fila-form .field--corto { flex: 0 1 10rem; }
      .acciones { text-align: right; }
      .acciones .btn { margin-left: 4px; }
      .filtro { padding: 16px 16px 0; }
      .filtro .field { max-width: 18rem; }
      .sr-only {
        position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px;
        overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0;
      }
      .dialog-backdrop {
        position: fixed; inset: 0; z-index: 1500; display: grid; place-items: center; padding: 1rem;
        background: rgb(15 23 42 / 55%);
      }
      .dialog {
        width: min(28rem, 100%); background: var(--surface); border-radius: 1rem;
        padding: 1.5rem; box-shadow: var(--shadow-lg);
      }
      .dialog h2 { margin-top: 0; font-size: 1.15rem; }
      .dialog p { color: var(--text-muted); line-height: 1.5; }
      .dialog__actions { display: flex; justify-content: flex-end; gap: 0.75rem; margin-top: 1.5rem; }
      @media (max-width: 700px) {
        .acciones { text-align: left; }
        .acciones .btn { margin: 0 4px 4px 0; }
      }
    `,
  ],
})
export class CatalogosPageComponent implements OnInit {
  private readonly servicio = inject(CatalogosService);
  private readonly fb = inject(FormBuilder);
  private readonly notifications = inject(NotificationService);

  readonly tabs: { id: Seccion; label: string }[] = [
    { id: 'materias', label: 'Materias' },
    { id: 'profesores', label: 'Profesores' },
    { id: 'grupos', label: 'Grupos' },
    { id: 'imparticiones', label: 'Profesor por grupo' },
  ];

  readonly seccion = signal<Seccion>('materias');
  readonly cargando = signal(true);
  readonly guardando = signal(false);
  readonly error = signal('');
  readonly filtroGrupo = signal(0);

  readonly asignacionEliminar = signal<ImparticionDetalle | null>(null);
  readonly mostrarReasignar = signal(false);
  readonly asignacionReasignar = signal<ImparticionDetalle | null>(null);
  readonly guardandoReasignar = signal(false);

  readonly materias = signal<Materia[]>([]);
  readonly profesores = signal<Profesor[]>([]);
  readonly grupos = signal<Grupo[]>([]);
  readonly imparticiones = signal<ImparticionDetalle[]>([]);

  readonly materiaId = signal<number | null>(null);
  readonly profesorId = signal<number | null>(null);
  readonly grupoId = signal<number | null>(null);

  readonly materiasActivas = computed(() => this.materias().filter((materia) => materia.activo));
  readonly profesoresActivos = computed(() =>
    this.profesores().filter((profesor) => profesor.activo),
  );
  readonly gruposActivos = computed(() => this.grupos().filter((grupo) => grupo.activo));
  readonly imparticionesFiltradas = computed(() => {
    const filtro = this.filtroGrupo();
    return filtro === 0
      ? this.imparticiones()
      : this.imparticiones().filter((imparticion) => imparticion.id_grupo === filtro);
  });

  readonly materiaForm = this.fb.nonNullable.group({
    nombre: ['', [Validators.required, Validators.maxLength(120)]],
  });

  readonly profesorForm = this.fb.nonNullable.group({
    nombre: ['', [Validators.required, Validators.maxLength(80)]],
    apellidos: ['', [Validators.required, Validators.maxLength(120)]],
  });

  readonly grupoForm = this.fb.nonNullable.group({
    clave: ['', [Validators.required, Validators.pattern(/^[A-Za-z0-9][A-Za-z0-9_-]{1,19}$/)]],
    num_alumnos: [0, [Validators.required, Validators.min(0), Validators.max(500)]],
  });

  readonly imparticionForm = this.fb.nonNullable.group({
    id_grupo: [0, [Validators.min(1)]],
    id_profesor: [0, [Validators.min(1)]],
    id_materia: [0, [Validators.min(1)]],
  });

  readonly reasignarForm = this.fb.nonNullable.group({
    id_grupo: [0, [Validators.min(1)]],
    id_profesor: [0, [Validators.min(1)]],
    id_materia: [0, [Validators.min(1)]],
  });

  ngOnInit(): void {
    void this.cargar();
  }

  async cargar(): Promise<void> {
    this.cargando.set(true);
    this.error.set('');
    try {
      const [materias, profesores, grupos, imparticiones] = await Promise.all([
        this.servicio.materias(),
        this.servicio.profesores(),
        this.servicio.grupos(),
        this.servicio.imparticiones(),
      ]);
      this.materias.set(materias);
      this.profesores.set(profesores);
      this.grupos.set(grupos);
      this.imparticiones.set(imparticiones);
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'No fue posible cargar los catálogos.');
    } finally {
      this.cargando.set(false);
    }
  }

  // -------------------------------------------------------------------
  // Materias
  // -------------------------------------------------------------------
  editarMateria(materia: Materia): void {
    this.materiaId.set(materia.id_materia);
    this.materiaForm.setValue({ nombre: materia.nombre });
  }

  cancelarMateria(): void {
    this.materiaId.set(null);
    this.materiaForm.reset({ nombre: '' });
  }

  async guardarMateria(): Promise<void> {
    if (this.materiaForm.invalid) {
      this.materiaForm.markAllAsTouched();
      return;
    }
    this.guardando.set(true);
    try {
      const { nombre } = this.materiaForm.getRawValue();
      await this.servicio.guardarMateria({
        id_materia: this.materiaId() ?? undefined,
        nombre,
        activo: true,
      });
      this.notifications.success(this.materiaId() ? 'Materia actualizada.' : 'Materia creada.');
      this.cancelarMateria();
      await this.cargar();
    } catch (error) {
      this.notifications.error(error instanceof Error ? error.message : 'No fue posible guardar la materia.');
    } finally {
      this.guardando.set(false);
    }
  }

  async alternarMateria(materia: Materia): Promise<void> {
    try {
      await this.servicio.cambiarActivoMateria(materia.id_materia, !materia.activo);
      await this.cargar();
    } catch (error) {
      this.notifications.error(error instanceof Error ? error.message : 'No fue posible actualizar.');
    }
  }

  // -------------------------------------------------------------------
  // Profesores
  // -------------------------------------------------------------------
  editarProfesor(profesor: Profesor): void {
    this.profesorId.set(profesor.id_profesor);
    this.profesorForm.setValue({ nombre: profesor.nombre, apellidos: profesor.apellidos });
  }

  cancelarProfesor(): void {
    this.profesorId.set(null);
    this.profesorForm.reset({ nombre: '', apellidos: '' });
  }

  async guardarProfesor(): Promise<void> {
    if (this.profesorForm.invalid) {
      this.profesorForm.markAllAsTouched();
      return;
    }
    this.guardando.set(true);
    try {
      const { nombre, apellidos } = this.profesorForm.getRawValue();
      await this.servicio.guardarProfesor({
        id_profesor: this.profesorId() ?? undefined,
        nombre,
        apellidos,
        activo: true,
      });
      this.notifications.success(this.profesorId() ? 'Profesor actualizado.' : 'Profesor creado.');
      this.cancelarProfesor();
      await this.cargar();
    } catch (error) {
      this.notifications.error(error instanceof Error ? error.message : 'No fue posible guardar el profesor.');
    } finally {
      this.guardando.set(false);
    }
  }

  async alternarProfesor(profesor: Profesor): Promise<void> {
    try {
      await this.servicio.cambiarActivoProfesor(profesor.id_profesor, !profesor.activo);
      await this.cargar();
    } catch (error) {
      this.notifications.error(error instanceof Error ? error.message : 'No fue posible actualizar.');
    }
  }

  // -------------------------------------------------------------------
  // Grupos
  // -------------------------------------------------------------------
  editarGrupo(grupo: Grupo): void {
    this.grupoId.set(grupo.id_grupo);
    this.grupoForm.setValue({ clave: grupo.clave, num_alumnos: grupo.num_alumnos });
  }

  cancelarGrupo(): void {
    this.grupoId.set(null);
    this.grupoForm.reset({ clave: '', num_alumnos: 0 });
  }

  async guardarGrupo(): Promise<void> {
    if (this.grupoForm.invalid) {
      this.grupoForm.markAllAsTouched();
      return;
    }
    this.guardando.set(true);
    try {
      const { clave, num_alumnos } = this.grupoForm.getRawValue();
      await this.servicio.guardarGrupo({
        id_grupo: this.grupoId() ?? undefined,
        clave,
        num_alumnos,
        activo: true,
      });
      this.notifications.success(this.grupoId() ? 'Grupo actualizado.' : 'Grupo creado.');
      this.cancelarGrupo();
      await this.cargar();
    } catch (error) {
      this.notifications.error(error instanceof Error ? error.message : 'No fue posible guardar el grupo.');
    } finally {
      this.guardando.set(false);
    }
  }

  async alternarGrupo(grupo: Grupo): Promise<void> {
    try {
      await this.servicio.cambiarActivoGrupo(grupo.id_grupo, !grupo.activo);
      await this.cargar();
    } catch (error) {
      this.notifications.error(error instanceof Error ? error.message : 'No fue posible actualizar.');
    }
  }

  // -------------------------------------------------------------------
  // Imparticiones
  // -------------------------------------------------------------------
  async crearImparticion(): Promise<void> {
    const { id_grupo, id_profesor, id_materia } = this.imparticionForm.getRawValue();
    if (id_grupo < 1 || id_profesor < 1 || id_materia < 1) {
      this.notifications.warning('Selecciona grupo, profesor y materia.');
      return;
    }
    this.guardando.set(true);
    try {
      const duplicada = await this.servicio.asignacionExiste(id_grupo, id_profesor, id_materia);
      if (duplicada) {
        this.notifications.error('Ya existe una asignación con ese grupo, profesor y materia.');
        return;
      }
      await this.servicio.crearImparticion({ id_grupo, id_profesor, id_materia });
      this.notifications.success('Profesor asignado al grupo.');
      this.imparticionForm.reset({ id_grupo: 0, id_profesor: 0, id_materia: 0 });
      await this.cargar();
    } catch (error) {
      this.notifications.error(error instanceof Error ? error.message : 'No fue posible crear la asignación.');
    } finally {
      this.guardando.set(false);
    }
  }

  async alternarImparticion(imparticion: ImparticionDetalle): Promise<void> {
    try {
      await this.servicio.cambiarActivoImparticion(imparticion.id_imparticion, !imparticion.activo);
      await this.cargar();
    } catch (error) {
      this.notifications.error(error instanceof Error ? error.message : 'No fue posible actualizar.');
    }
  }

  abrirEliminar(imparticion: ImparticionDetalle): void {
    this.asignacionEliminar.set(imparticion);
  }

  cerrarEliminar(): void {
    this.asignacionEliminar.set(null);
  }

  async eliminarAsignacion(imparticion: ImparticionDetalle): Promise<void> {
    this.cerrarEliminar();
    const tieneRespuestas = await this.servicio.tieneRespuestas(imparticion.id_imparticion);
    if (tieneRespuestas) {
      this.notifications.warning(
        'La asignación ya tiene evaluaciones registradas; no se puede eliminar. Usa Desactivar.',
      );
      return;
    }
    try {
      await this.servicio.eliminarImparticion(imparticion.id_imparticion);
      this.notifications.success('Asignación eliminada.');
      await this.cargar();
    } catch (error) {
      this.notifications.error(error instanceof Error ? error.message : 'No fue posible eliminar la asignación.');
    }
  }

  abrirReasignar(imparticion: ImparticionDetalle): void {
    this.asignacionReasignar.set(imparticion);
    this.mostrarReasignar.set(true);
    this.reasignarForm.setValue({
      id_grupo: imparticion.id_grupo,
      id_profesor: imparticion.id_profesor,
      id_materia: imparticion.id_materia,
    });
  }

  cerrarReasignar(): void {
    this.mostrarReasignar.set(false);
    this.asignacionReasignar.set(null);
  }

  async guardarReasignacion(): Promise<void> {
    const asignacion = this.asignacionReasignar();
    if (!asignacion) {
      return;
    }
    const form = this.reasignarForm;
    if (form.invalid) {
      form.markAllAsTouched();
      return;
    }
    const { id_grupo, id_profesor, id_materia } = form.getRawValue();
    this.guardandoReasignar.set(true);
    try {
      const duplicada = await this.servicio.asignacionExiste(id_grupo, id_profesor, id_materia);
      if (duplicada) {
        this.notifications.error('Ya existe una asignación con ese grupo, profesor y materia.');
        return;
      }
      await this.servicio.reasignarImparticion(asignacion.id_imparticion, { id_grupo, id_profesor, id_materia });
      this.notifications.success('Asignación reasignada.');
      this.cerrarReasignar();
      await this.cargar();
    } catch (error) {
      this.notifications.error(error instanceof Error ? error.message : 'No fue posible reasignar la asignación.');
    } finally {
      this.guardandoReasignar.set(false);
    }
  }
}
