import { Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router } from '@angular/router';
import { Observable, forkJoin } from 'rxjs';
import { debounceTime, distinctUntilChanged, map } from 'rxjs/operators';
import { Page, PageQuery } from '../../core/models/api.models';
import {
  Alumno,
  Cuenta,
  CuentaNueva,
  Grupo,
  ImparticionDetalle,
  Materia,
  Profesor,
  Role,
} from '../../core/models/domain.models';
import { NotificationService } from '../../core/services/notification.service';
import { LoaderComponent } from '../../shared/components/loader.component';
import { CsvImportComponent } from './csv-import.component';
import {
  AccionTabla,
  ConfiguracionListado,
  DatosConfirmacion,
  DatosDialogoCatalogo,
  DatosDialogoCuenta,
  DatosDialogoImparticion,
  FilaCatalogo,
  ResultadoCatalogo,
  SeccionCatalogos,
  SeccionListado,
  TipoCatalogo,
} from './catalogos.models';
import { CatalogosService } from './catalogos.service';
import { mensajeError } from './catalogos.util';
import { CatalogoFormDialogComponent } from './components/catalogo-form-dialog.component';
import { CatalogosTableComponent } from './components/catalogos-table.component';
import { ConfirmacionDialogComponent } from './components/confirmacion-dialog.component';
import { CuentaFormDialogComponent } from './components/cuenta-form-dialog.component';
import { ImparticionFormDialogComponent } from './components/imparticion-form-dialog.component';
import { InscripcionPanelComponent } from './components/inscripcion-panel.component';

interface EstadoListado {
  busqueda: string;
  pagina: number;
  tamano: number;
  orden: string;
  direccion: 'asc' | 'desc';
  items: unknown[];
  filas: FilaCatalogo[];
  total: number;
  cargando: boolean;
}

interface EntidadEditable {
  id: number;
  clave: string;
  nombre: string;
  apellidos?: string;
  activo: boolean;
}

function estadoInicial(orden: string): EstadoListado {
  return {
    busqueda: '',
    pagina: 1,
    tamano: 10,
    orden,
    direccion: 'asc',
    items: [],
    filas: [],
    total: 0,
    cargando: false,
  };
}

@Component({
  selector: 'app-catalogos-page',
  imports: [
    ReactiveFormsModule,
    CatalogosTableComponent,
    CsvImportComponent,
    InscripcionPanelComponent,
    LoaderComponent,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
  ],
  template: `
    <header class="cabecera">
      <div>
        <h1>Catálogos</h1>
        <p>Administra profesores, materias, grupos, alumnos, cuentas e imparticiones.</p>
      </div>
      <span class="badge">Solo administradores</span>
    </header>

    <nav class="tabs" aria-label="Secciones de catálogos">
      @for (seccion of secciones; track seccion.key) {
        <button
          mat-button
          type="button"
          class="tab"
          [class.tab--active]="seccion.key === seccionActual()"
          [attr.aria-current]="seccion.key === seccionActual() ? 'page' : null"
          (click)="cambiarSeccion(seccion.key)"
        >
          {{ seccion.etiqueta }}
        </button>
      }
    </nav>

    @if (seccionActual() === 'inscripciones') {
      <app-inscripcion-panel />
    } @else if (seccionActual() === 'importacion') {
      <app-csv-import (importado)="recargarTrasImportacion()" />
    } @else {
      <section class="card" [attr.aria-labelledby]="'titulo-' + seccionActual()">
        <div class="page-header">
          <div>
            <h2 [id]="'titulo-' + seccionActual()">{{ configuracion().titulo }}</h2>
            <p>{{ configuracion().descripcion }}</p>
          </div>
          <button mat-flat-button color="primary" type="button" (click)="nuevo()">
            {{ etiquetaNuevo() }}
          </button>
        </div>

        <mat-form-field appearance="outline" class="buscador">
          <mat-label>Buscar</mat-label>
          <input
            matInput
            type="search"
            [formControl]="controlBusqueda"
            [placeholder]="configuracion().buscador"
          />
        </mat-form-field>

        @if (estado().cargando) {
          <app-loader label="Cargando registros…" />
        } @else {
          <app-catalogos-table
            [columns]="configuracion().columnas"
            [rows]="estado().filas"
            [page]="estado().pagina"
            [pageSize]="estado().tamano"
            [total]="estado().total"
            [sort]="estado().orden"
            [direccion]="estado().direccion"
            [actions]="acciones()"
            [ariaLabel]="configuracion().titulo"
            (pageChange)="cambiarPagina($event)"
            (sortChange)="cambiarOrden($event)"
            (rowAction)="onAccion($event)"
          />
        }
      </section>
    }
  `,
  styles: [
    `
      .cabecera {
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
      .cabecera h1 { color: #ffffff; margin: 0; font-size: 24px; }
      .cabecera p { color: #dce7f4; margin: 0.25rem 0 0; }
      .cabecera .badge { background: rgb(255 255 255 / 16%); color: #ffffff; }
      .tabs { display: flex; flex-wrap: wrap; gap: 0.25rem; border-bottom: 1px solid var(--border); margin-bottom: 1rem; }
      .tab { border-radius: 0; min-height: 44px; }
      .tab--active { background: var(--primary-soft); color: var(--primary); font-weight: 700; box-shadow: inset 0 -3px 0 var(--primary); }
      .buscador { width: min(28rem, 100%); margin-bottom: 1rem; }
      .page-header { margin-bottom: 0.75rem; }
    `,
  ],
})
export class CatalogosPageComponent implements OnInit {
  private readonly servicio = inject(CatalogosService);
  private readonly notificaciones = inject(NotificationService);
  private readonly dialog = inject(MatDialog);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly secciones: { key: SeccionCatalogos; etiqueta: string }[] = [
    { key: 'profesores', etiqueta: 'Profesores' },
    { key: 'materias', etiqueta: 'Materias' },
    { key: 'grupos', etiqueta: 'Grupos' },
    { key: 'alumnos', etiqueta: 'Alumnos' },
    { key: 'cuentas', etiqueta: 'Cuentas' },
    { key: 'inscripciones', etiqueta: 'Inscripciones' },
    { key: 'imparticiones', etiqueta: 'Imparticiones' },
    { key: 'importacion', etiqueta: 'Importación CSV' },
  ];

  readonly seccionActual = signal<SeccionCatalogos>('profesores');
  readonly controlBusqueda = new FormControl('', { nonNullable: true });

  readonly estados = signal<Record<SeccionListado, EstadoListado>>({
    profesores: estadoInicial('nombre'),
    materias: estadoInicial('nombre'),
    grupos: estadoInicial('clave'),
    alumnos: estadoInicial('clave'),
    cuentas: estadoInicial('clave'),
    imparticiones: estadoInicial('grupo'),
  });

  private readonly configuraciones: Record<SeccionListado, ConfiguracionListado> = {
    profesores: {
      titulo: 'Profesores',
      descripcion: 'Alta, edición, baja lógica y acceso de los profesores registrados.',
      columnas: [
        { key: 'clave', header: 'Clave' },
        { key: 'nombre', header: 'Nombre' },
        { key: 'acceso', header: 'Acceso' },
        { key: 'activo', header: 'Estado', align: 'center' },
      ],
      ordenInicial: 'nombre',
      buscador: 'Buscar por nombre o clave',
    },
    materias: {
      titulo: 'Materias',
      descripcion: 'Catálogo de materias disponibles para las imparticiones.',
      columnas: [
        { key: 'clave', header: 'Clave' },
        { key: 'nombre', header: 'Nombre' },
        { key: 'activo', header: 'Estado', align: 'center' },
      ],
      ordenInicial: 'nombre',
      buscador: 'Buscar por nombre o clave',
    },
    grupos: {
      titulo: 'Grupos',
      descripcion: 'Grupos académicos; consulta su detalle desde la tabla.',
      columnas: [
        { key: 'clave', header: 'Clave' },
        { key: 'nombre', header: 'Nombre' },
        { key: 'activo', header: 'Estado', align: 'center' },
      ],
      ordenInicial: 'clave',
      buscador: 'Buscar por clave (por ejemplo, GSI0252) o nombre',
    },
    alumnos: {
      titulo: 'Alumnos',
      descripcion: 'Alta, edición, baja lógica y acceso de los alumnos registrados.',
      columnas: [
        { key: 'clave', header: 'Clave' },
        { key: 'nombre', header: 'Nombre' },
        { key: 'acceso', header: 'Acceso' },
        { key: 'activo', header: 'Estado', align: 'center' },
      ],
      ordenInicial: 'clave',
      buscador: 'Buscar por clave, nombre o apellidos',
    },
    cuentas: {
      titulo: 'Cuentas de acceso',
      descripcion: 'Cuentas de alumnos, profesores y administradores. Las contraseñas nunca se muestran.',
      columnas: [
        { key: 'clave', header: 'Clave de usuario' },
        { key: 'rol', header: 'Rol' },
        { key: 'personaId', header: 'Persona (id)' },
        { key: 'estado', header: 'Estado', align: 'center' },
      ],
      ordenInicial: 'clave',
      buscador: 'Buscar por clave de usuario o rol',
    },
    imparticiones: {
      titulo: 'Imparticiones',
      descripcion: 'Asignación de un grupo, un profesor y una materia en un solo formulario.',
      columnas: [
        { key: 'grupo', header: 'Grupo' },
        { key: 'profesor', header: 'Profesor' },
        { key: 'materia', header: 'Materia' },
        { key: 'activo', header: 'Estado', align: 'center' },
      ],
      ordenInicial: 'grupo',
      buscador: 'Buscar por grupo, profesor o materia',
    },
  };

  constructor() {
    this.controlBusqueda.valueChanges
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe((termino) => {
        const seccion = this.seccionActual();
        if (!this.esListado(seccion)) {
          return;
        }
        this.actualizarEstado(seccion, { busqueda: termino, pagina: 1 });
        this.cargar();
      });
  }

  ngOnInit(): void {
    this.cargar();
  }

  configuracion(): ConfiguracionListado {
    const seccion = this.seccionActual();
    return this.configuraciones[this.esListado(seccion) ? seccion : 'profesores'];
  }

  estado(): EstadoListado {
    const seccion = this.seccionActual();
    return this.estados()[this.esListado(seccion) ? seccion : 'profesores'];
  }

  etiquetaNuevo(): string {
    switch (this.seccionActual()) {
      case 'profesores':
        return 'Nuevo profesor';
      case 'materias':
        return 'Nueva materia';
      case 'grupos':
        return 'Nuevo grupo';
      case 'alumnos':
        return 'Nuevo alumno';
      case 'cuentas':
        return 'Nueva cuenta';
      case 'imparticiones':
        return 'Nueva impartición';
      default:
        return 'Nuevo registro';
    }
  }

  acciones(): AccionTabla[] {
    const editar: AccionTabla = { action: 'editar', label: 'Editar' };
    const baja: AccionTabla = { action: 'baja', label: 'Dar de baja', danger: true };
    switch (this.seccionActual()) {
      case 'profesores':
      case 'alumnos':
        return [
          { action: 'acceso', label: 'Crear acceso', visible: (fila) => fila['acceso'] === 'Sin acceso' },
          editar,
          baja,
        ];
      case 'materias':
        return [editar, baja];
      case 'grupos':
        return [{ action: 'detalle', label: 'Ver detalle' }, editar, baja];
      case 'cuentas':
        return [
          { action: 'restablecer', label: 'Restablecer contraseña' },
          {
            action: 'desactivar',
            label: 'Desactivar cuenta',
            visible: (fila) => fila['estado'] === 'Activa',
            danger: true,
          },
        ];
      case 'imparticiones':
        return [baja];
      default:
        return [];
    }
  }

  cambiarSeccion(seccion: SeccionCatalogos): void {
    if (seccion === this.seccionActual()) {
      return;
    }
    this.seccionActual.set(seccion);
    this.controlBusqueda.setValue(this.esListado(seccion) ? this.estados()[seccion].busqueda : '', {
      emitEvent: false,
    });
    this.cargar();
  }

  cambiarPagina(pagina: number): void {
    const seccion = this.seccionActual();
    if (!this.esListado(seccion)) {
      return;
    }
    this.actualizarEstado(seccion, { pagina });
    this.cargar();
  }

  cambiarOrden(columna: string): void {
    const seccion = this.seccionActual();
    if (!this.esListado(seccion)) {
      return;
    }
    const actual = this.estados()[seccion];
    this.actualizarEstado(seccion, {
      orden: columna,
      direccion: actual.orden === columna && actual.direccion === 'asc' ? 'desc' : 'asc',
      pagina: 1,
    });
    this.cargar();
  }

  nuevo(): void {
    const seccion = this.seccionActual();
    if (seccion === 'imparticiones') {
      this.abrirImparticion();
      return;
    }
    if (this.esTipoCatalogo(seccion)) {
      this.abrirCatalogo(seccion);
      return;
    }
    if (seccion === 'cuentas') {
      this.abrirCuenta();
    }
  }

  onAccion(evento: { action: string; row: FilaCatalogo }): void {
    const seccion = this.seccionActual();
    const id = Number(evento.row['id']);
    if (!Number.isInteger(id)) {
      return;
    }
    switch (evento.action) {
      case 'editar': {
        if (this.esTipoCatalogo(seccion)) {
          const entidad = this.entidadPorId<EntidadEditable>(id);
          if (entidad) {
            this.abrirCatalogo(seccion, entidad);
          }
        }
        break;
      }
      case 'detalle':
        void this.router.navigate(['/app/catalogos/grupos', id]);
        break;
      case 'acceso': {
        const rol: Role = seccion === 'profesores' ? 'PROFESOR' : 'ALUMNO';
        this.abrirCuenta(rol, id);
        break;
      }
      case 'baja': {
        const nombre = String(evento.row['nombre'] ?? evento.row['clave'] ?? 'el registro');
        this.confirmarBaja(id, nombre);
        break;
      }
      case 'restablecer':
        this.confirmarRestablecer(id);
        break;
      case 'desactivar':
        this.confirmarDesactivar(id);
        break;
    }
  }

  recargarTrasImportacion(): void {
    const seccion = this.seccionActual();
    if (this.esListado(seccion) && (seccion === 'alumnos' || seccion === 'cuentas')) {
      this.cargar();
    }
  }

  private cargar(): void {
    const seccion = this.seccionActual();
    if (!this.esListado(seccion)) {
      return;
    }
    const actual = this.estados()[seccion];
    const query: PageQuery = {
      busqueda: actual.busqueda || undefined,
      page: actual.pagina,
      pageSize: actual.tamano,
      orden: actual.orden,
      direccion: actual.direccion,
    };
    this.actualizarEstado(seccion, { cargando: true });
    this.peticionListado(seccion, query).subscribe({
      next: (pagina) =>
        this.actualizarEstado(seccion, {
          items: pagina.items,
          filas: this.convertirFilas(seccion, pagina.items),
          total: pagina.total,
          cargando: false,
        }),
      error: (error: unknown) => {
        this.actualizarEstado(seccion, { cargando: false });
        this.notificaciones.error(mensajeError(error, 'No se pudo cargar el catálogo.'));
      },
    });
  }

  private peticionListado(seccion: SeccionListado, query: PageQuery): Observable<Page<unknown>> {
    switch (seccion) {
      case 'profesores':
        return this.servicio.profesores(query);
      case 'materias':
        return this.servicio.materias(query);
      case 'grupos':
        return this.servicio.grupos(query);
      case 'alumnos':
        return this.servicio.alumnos(query);
      case 'cuentas':
        return this.servicio.cuentas(query);
      case 'imparticiones':
        return this.servicio.imparticiones(query);
    }
  }

  private convertirFilas(seccion: SeccionListado, items: unknown[]): FilaCatalogo[] {
    switch (seccion) {
      case 'profesores':
        return (items as Profesor[]).map((profesor) => ({
          id: profesor.id,
          clave: profesor.clave,
          nombre: `${profesor.nombre} ${profesor.apellidos}`.trim(),
          acceso: profesor.cuentaId === undefined ? 'Sin acceso' : 'Con acceso',
          activo: profesor.activo ? 'Activo' : 'Inactivo',
        }));
      case 'materias':
        return (items as Materia[]).map((materia) => ({
          id: materia.id,
          clave: materia.clave,
          nombre: materia.nombre,
          activo: materia.activo ? 'Activo' : 'Inactivo',
        }));
      case 'grupos':
        return (items as Grupo[]).map((grupo) => ({
          id: grupo.id,
          clave: grupo.clave,
          nombre: grupo.nombre,
          activo: grupo.activo ? 'Activo' : 'Inactivo',
        }));
      case 'alumnos':
        return (items as Alumno[]).map((alumno) => ({
          id: alumno.id,
          clave: alumno.clave,
          nombre: `${alumno.nombre} ${alumno.apellidos}`.trim(),
          acceso: alumno.cuentaId === undefined ? 'Sin acceso' : 'Con acceso',
          activo: alumno.activo ? 'Activo' : 'Inactivo',
        }));
      case 'cuentas':
        return items.map((item) => {
          const cuenta = item as Cuenta;
          return {
            id: cuenta.id,
            clave: cuenta.clave,
            rol: this.etiquetaRol(cuenta.rol),
            personaId: cuenta.personaId,
            estado: cuenta.activa ? 'Activa' : 'Inactiva',
          };
        });
      case 'imparticiones':
        return (items as ImparticionDetalle[]).map((imparticion) => ({
          id: imparticion.id,
          grupo: imparticion.grupo,
          profesor: imparticion.profesor,
          materia: imparticion.materia,
          activo: imparticion.activo ? 'Activo' : 'Inactivo',
        }));
    }
  }

  private abrirCatalogo(tipo: TipoCatalogo, entidad?: EntidadEditable): void {
    const datos: DatosDialogoCatalogo = entidad ? { tipo, entidad } : { tipo };
    this.dialog
      .open<CatalogoFormDialogComponent, DatosDialogoCatalogo, ResultadoCatalogo | undefined>(
        CatalogoFormDialogComponent,
        { data: datos, width: '540px' },
      )
      .afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((resultado) => {
        if (resultado) {
          this.guardarCatalogo(tipo, resultado);
        }
      });
  }

  private guardarCatalogo(tipo: TipoCatalogo, resultado: ResultadoCatalogo): void {
    let peticion: Observable<unknown>;
    switch (tipo) {
      case 'profesores':
        peticion = this.servicio.guardarProfesor({
          id: resultado.id,
          clave: resultado.clave,
          nombre: resultado.nombre,
          apellidos: resultado.apellidos,
          activo: resultado.activo,
        });
        break;
      case 'materias':
        peticion = this.servicio.guardarMateria({
          id: resultado.id,
          clave: resultado.clave,
          nombre: resultado.nombre,
          activo: resultado.activo,
        });
        break;
      case 'grupos':
        peticion = this.servicio.guardarGrupo({
          id: resultado.id,
          clave: resultado.clave,
          nombre: resultado.nombre,
          activo: resultado.activo,
        });
        break;
      case 'alumnos':
        peticion = this.servicio.guardarAlumno({
          id: resultado.id,
          clave: resultado.clave,
          nombre: resultado.nombre,
          apellidos: resultado.apellidos,
          activo: resultado.activo,
        });
        break;
    }
    peticion.subscribe({
      next: () => {
        this.notificaciones.success(
          resultado.id ? 'El registro se actualizó correctamente.' : 'El registro se creó correctamente.',
        );
        this.cargar();
      },
      error: (error: unknown) =>
        this.notificaciones.error(mensajeError(error, 'No se pudo guardar el registro.')),
    });
  }

  private abrirCuenta(rol?: Role, personaId?: number): void {
    this.opcionesCuenta().subscribe({
      next: (opciones) =>
        this.dialog
          .open<CuentaFormDialogComponent, DatosDialogoCuenta, CuentaNueva | undefined>(
            CuentaFormDialogComponent,
            { data: { ...opciones, rol, personaId }, width: '540px' },
          )
          .afterClosed()
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe((cuenta) => {
            if (!cuenta) {
              return;
            }
            this.servicio.crearCuenta(cuenta).subscribe({
              next: () => {
                this.notificaciones.success('La cuenta se creó correctamente.');
                this.cargar();
              },
              error: (error: unknown) =>
                this.notificaciones.error(mensajeError(error, 'No se pudo crear la cuenta.')),
            });
          }),
      error: (error: unknown) =>
        this.notificaciones.error(mensajeError(error, 'No se pudieron cargar los catálogos de personas.')),
    });
  }

  private abrirImparticion(): void {
    forkJoin({
      grupos: this.servicio.grupos({ page: 1, pageSize: 100, orden: 'clave' }),
      profesores: this.servicio.profesores({ page: 1, pageSize: 100, orden: 'nombre' }),
      materias: this.servicio.materias({ page: 1, pageSize: 100, orden: 'nombre' }),
    }).subscribe({
      next: ({ grupos, profesores, materias }) => {
        const datos: DatosDialogoImparticion = {
          grupos: grupos.items.map((grupo) => ({ value: grupo.id, label: `${grupo.clave} — ${grupo.nombre}` })),
          profesores: profesores.items.map((profesor) => ({
            value: profesor.id,
            label: `${profesor.nombre} ${profesor.apellidos}`.trim(),
          })),
          materias: materias.items.map((materia) => ({ value: materia.id, label: materia.nombre })),
        };
        this.dialog
          .open<ImparticionFormDialogComponent, DatosDialogoImparticion, boolean>(
            ImparticionFormDialogComponent,
            { data: datos, width: '540px' },
          )
          .afterClosed()
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe((creado) => {
            if (creado) {
              this.notificaciones.success('La impartición se creó correctamente.');
              this.cargar();
            }
          });
      },
      error: (error: unknown) =>
        this.notificaciones.error(mensajeError(error, 'No se pudieron cargar los catálogos de impartición.')),
    });
  }

  private opcionesCuenta(): Observable<DatosDialogoCuenta> {
    return forkJoin({
      profesores: this.servicio.profesores({ page: 1, pageSize: 100, orden: 'nombre' }),
      alumnos: this.servicio.alumnos({ page: 1, pageSize: 100, orden: 'clave' }),
    }).pipe(
      map(({ profesores, alumnos }) => ({
        profesores: profesores.items.map((profesor) => ({
          value: profesor.id,
          label: `${profesor.clave} — ${profesor.nombre} ${profesor.apellidos}`.trim(),
        })),
        alumnos: alumnos.items.map((alumno) => ({
          value: alumno.id,
          label: `${alumno.clave} — ${alumno.nombre} ${alumno.apellidos}`.trim(),
        })),
      })),
    );
  }

  private confirmarBaja(id: number, nombre: string): void {
    this.confirmar({
      titulo: 'Confirmar baja',
      mensaje: `¿Deseas dar de baja «${nombre}»?`,
      advertencia: 'Puede haber sesiones asociadas: revísalas antes de continuar. La baja es lógica y conserva el historial.',
      etiquetaConfirmar: 'Dar de baja',
      peligro: true,
    }).subscribe((confirmado) => {
      if (!confirmado) {
        return;
      }
      this.operacionBaja(id).subscribe({
        next: () => {
          this.notificaciones.success('El registro se dio de baja correctamente.');
          this.cargar();
        },
        error: (error: unknown) =>
          this.notificaciones.error(mensajeError(error, 'No se pudo dar de baja el registro.')),
      });
    });
  }

  private operacionBaja(id: number): Observable<void> {
    const seccion = this.seccionActual();
    switch (seccion) {
      case 'profesores':
        return this.servicio.bajaProfesor(id);
      case 'materias':
        return this.servicio.bajaMateria(id);
      case 'grupos':
        return this.servicio.bajaGrupo(id);
      case 'alumnos':
        return this.servicio.bajaAlumno(id);
      case 'imparticiones':
        return this.servicio.bajaImparticion(id);
      default:
        throw new Error('Sección no válida para dar de baja.');
    }
  }

  private confirmarRestablecer(id: number): void {
    this.confirmar({
      titulo: 'Restablecer contraseña',
      mensaje: '¿Deseas restablecer la contraseña de esta cuenta?',
      advertencia: 'Se generará una contraseña temporal. Entrégala por un canal seguro; el sistema no la muestra ni la conserva en texto legible.',
      etiquetaConfirmar: 'Restablecer',
    }).subscribe((confirmado) => {
      if (!confirmado) {
        return;
      }
      this.servicio.restablecerContrasena(id).subscribe({
        next: () =>
          this.notificaciones.success(
            'La contraseña se restableció. Entrégala al usuario por un canal seguro.',
          ),
        error: (error: unknown) =>
          this.notificaciones.error(mensajeError(error, 'No se pudo restablecer la contraseña.')),
      });
    });
  }

  private confirmarDesactivar(id: number): void {
    this.confirmar({
      titulo: 'Desactivar cuenta',
      mensaje: '¿Deseas desactivar esta cuenta de acceso?',
      advertencia: 'La cuenta dejará de poder iniciar sesión. Puede haber sesiones o encuestas asociadas al usuario.',
      etiquetaConfirmar: 'Desactivar',
      peligro: true,
    }).subscribe((confirmado) => {
      if (!confirmado) {
        return;
      }
      this.servicio.desactivarCuenta(id).subscribe({
        next: () => {
          this.notificaciones.success('La cuenta se desactivó correctamente.');
          this.cargar();
        },
        error: (error: unknown) =>
          this.notificaciones.error(mensajeError(error, 'No se pudo desactivar la cuenta.')),
      });
    });
  }

  private confirmar(datos: DatosConfirmacion): Observable<boolean | undefined> {
    return this.dialog
      .open<ConfirmacionDialogComponent, DatosConfirmacion, boolean>(ConfirmacionDialogComponent, {
        data: datos,
        width: '520px',
      })
      .afterClosed();
  }

  private entidadPorId<T extends { id: number }>(id: number): T | undefined {
    return this.estado().items.find(
      (item): item is T => typeof item === 'object' && item !== null && 'id' in item && item.id === id,
    );
  }

  private actualizarEstado(seccion: SeccionListado, cambios: Partial<EstadoListado>): void {
    this.estados.update((actual) => ({
      ...actual,
      [seccion]: { ...actual[seccion], ...cambios },
    }));
  }

  private esListado(seccion: SeccionCatalogos): seccion is SeccionListado {
    return seccion !== 'inscripciones' && seccion !== 'importacion';
  }

  private esTipoCatalogo(seccion: SeccionCatalogos): seccion is TipoCatalogo {
    return seccion === 'profesores' || seccion === 'materias' || seccion === 'grupos' || seccion === 'alumnos';
  }

  private etiquetaRol(rol: Role): string {
    const etiquetas: Record<Role, string> = {
      ALUMNO: 'Alumno',
      PROFESOR: 'Profesor',
      ADMIN: 'Administrador',
    };
    return etiquetas[rol];
  }
}
