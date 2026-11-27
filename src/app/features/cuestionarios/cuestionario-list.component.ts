import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ConsultaCuestionarios, CUESTIONARIOS_API } from '../../core/api/api.tokens';
import { TableColumn } from '../../core/models/api.models';
import { Cuestionario, CuestionarioEstado } from '../../core/models/domain.models';
import { NotificationService } from '../../core/services/notification.service';
import { DataTableComponent } from '../../shared/components/data-table.component';
import { LoaderComponent } from '../../shared/components/loader.component';
import {
  ESTADOS_CUESTIONARIO,
  estadoDesdeTexto,
  etiquetaEstado,
  mensajeError,
  siguienteEstado,
} from './cuestionarios.utils';

interface AccionFila {
  action: string;
  row: Record<string, unknown>;
}

@Component({
  selector: 'app-cuestionario-list',
  standalone: true,
  imports: [RouterLink, DataTableComponent, LoaderComponent],
  template: `
    <header class="cabecera">
      <div>
        <h1>Cuestionarios</h1>
        <p>Consulta, edita y versiona los cuestionarios de evaluación.</p>
      </div>
      <a class="btn btn--claro" routerLink="/app/cuestionarios/nuevo">Nuevo cuestionario</a>
    </header>

    <section class="card toolbar" aria-label="Filtros de cuestionarios">
      <div class="field">
        <label for="buscar-cuestionario">Buscar por nombre</label>
        <input
          id="buscar-cuestionario"
          #buscar
          type="search"
          placeholder="Escribe un nombre"
          [value]="busqueda()"
          (input)="buscarPor(buscar.value)"
        />
      </div>
      <div class="field">
        <label for="estado-cuestionario">Estado</label>
        <select id="estado-cuestionario" #filtro [value]="estado()" (change)="filtrarPorEstado(filtro.value)">
          <option value="">Todos los estados</option>
          @for (estado of estados; track estado) {
            <option [value]="estado">{{ etiquetaEstado(estado) }}</option>
          }
        </select>
      </div>
      <button type="button" class="btn btn--ghost" (click)="limpiarFiltros()">Limpiar filtros</button>
    </section>

    @if (cargando()) {
      <app-loader label="Cargando cuestionarios…" />
    } @else {
      <section class="card card--flush" aria-label="Listado de cuestionarios">
        <app-data-table
          [columns]="columnas"
          [rows]="filas()"
          [page]="pagina()"
          [pageSize]="tamanoPagina"
          [total]="total()"
          [sort]="orden()"
          [dir]="direccion()"
          [actionButtons]="acciones"
          (pageChange)="cambiarPagina($event)"
          (sortChange)="cambiarOrden($event)"
          (rowAction)="ejecutarAccion($event)"
        />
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
        margin-bottom: 1rem;
        padding: 1.25rem 1.5rem;
        border-radius: var(--radius);
        background: #1F3A5F;
        color: #ffffff;
        box-shadow: var(--shadow-sm);
      }

      .cabecera h1 { margin: 0 0 0.25rem; color: #ffffff; }
      .cabecera p { margin: 0; color: #dce6f2; }
      .btn--claro { background: #ffffff; border-color: #ffffff; color: #1F3A5F; }
      .btn--claro:hover:not(:disabled) { background: var(--primary-soft); }

      @media (max-width: 640px) {
        .cabecera { align-items: flex-start; }
        .cabecera .btn { width: 100%; }
      }
    `,
  ],
})
export class CuestionarioListComponent implements OnInit {
  private readonly api = inject(CUESTIONARIOS_API);
  private readonly notificaciones = inject(NotificationService);
  private readonly router = inject(Router);

  readonly estados = ESTADOS_CUESTIONARIO;
  readonly columnas: TableColumn[] = [
    { key: 'nombre', header: 'Nombre' },
    { key: 'version', header: 'Versión', align: 'center', width: '7rem' },
    { key: 'estado', header: 'Estado', width: '9rem' },
    { key: 'cantidadPreguntas', header: 'Preguntas', align: 'center', width: '9rem' },
    { key: 'usadoEnSesion', header: 'Usado en sesión', align: 'center', width: '11rem' },
  ];
  readonly acciones: { action: string; label: string }[] = [
    { action: 'editar', label: 'Editar' },
    { action: 'duplicar', label: 'Duplicar' },
    { action: 'vista', label: 'Vista previa' },
    { action: 'estado', label: 'Cambiar estado' },
  ];
  readonly tamanoPagina = 10;

  readonly cargando = signal(true);
  readonly cuestionarios = signal<Cuestionario[]>([]);
  readonly busqueda = signal('');
  readonly estado = signal<CuestionarioEstado | ''>('');
  readonly pagina = signal(1);
  readonly total = signal(0);
  readonly orden = signal('nombre');
  readonly direccion = signal<'asc' | 'desc'>('asc');

  readonly filas = computed<Record<string, unknown>[]>(() =>
    this.cuestionarios().map((cuestionario) => ({
      id: cuestionario.id,
      nombre: cuestionario.nombre,
      version: cuestionario.version,
      estado: etiquetaEstado(cuestionario.estado),
      cantidadPreguntas: cuestionario.preguntas.length,
      usadoEnSesion: cuestionario.usadoEnSesion ? 'Sí' : 'No',
    })),
  );

  ngOnInit(): void {
    this.cargar();
  }

  etiquetaEstado(estado: CuestionarioEstado): string {
    return etiquetaEstado(estado);
  }

  buscarPor(valor: string): void {
    this.busqueda.set(valor);
    this.pagina.set(1);
    this.cargar();
  }

  filtrarPorEstado(valor: string): void {
    this.estado.set(estadoDesdeTexto(valor));
    this.pagina.set(1);
    this.cargar();
  }

  limpiarFiltros(): void {
    this.busqueda.set('');
    this.estado.set('');
    this.pagina.set(1);
    this.cargar();
  }

  cambiarPagina(pagina: number): void {
    this.pagina.set(pagina);
    this.cargar();
  }

  cambiarOrden(columna: string): void {
    if (this.orden() === columna) {
      this.direccion.update((direccion) => (direccion === 'asc' ? 'desc' : 'asc'));
    } else {
      this.orden.set(columna);
      this.direccion.set('asc');
    }
    this.pagina.set(1);
    this.cargar();
  }

  ejecutarAccion(evento: AccionFila): void {
    const id = evento.row['id'];
    if (typeof id !== 'number') {
      return;
    }
    const cuestionario = this.cuestionarios().find((item) => item.id === id);
    if (!cuestionario) {
      return;
    }
    if (evento.action === 'editar') {
      if (cuestionario.usadoEnSesion) {
        this.notificaciones.warning('Este cuestionario ya se usó en una sesión. Solo puedes duplicarlo.');
        return;
      }
      void this.router.navigate(['/app/cuestionarios', id, 'editar']);
      return;
    }
    if (evento.action === 'vista') {
      void this.router.navigate(['/app/cuestionarios', id, 'preview']);
      return;
    }
    if (evento.action === 'duplicar') {
      this.duplicar(id);
      return;
    }
    if (evento.action === 'estado') {
      if (cuestionario.usadoEnSesion) {
        this.notificaciones.warning('Este cuestionario ya se usó en una sesión. Solo puedes duplicarlo.');
        return;
      }
      this.cambiarEstado(id, siguienteEstado(cuestionario.estado));
    }
  }

  private cargar(): void {
    this.cargando.set(true);
    const estado = this.estado();
    const query: ConsultaCuestionarios = {
      page: this.pagina(),
      pageSize: this.tamanoPagina,
      busqueda: this.busqueda().trim() || undefined,
      orden: this.orden(),
      direccion: this.direccion(),
      estado: estado || undefined,
    };
    this.api.listarCuestionarios(query).subscribe({
      next: (pagina) => {
        this.cuestionarios.set(estado ? pagina.items.filter((item) => item.estado === estado) : pagina.items);
        this.total.set(pagina.total);
        this.cargando.set(false);
      },
      error: (error: unknown) => {
        this.cargando.set(false);
        this.notificaciones.error(mensajeError(error, 'No se pudo cargar la lista de cuestionarios.'));
      },
    });
  }

  private duplicar(id: number): void {
    this.api.duplicarCuestionario(id).subscribe({
      next: (copia) => {
        this.notificaciones.success(`Se creó la versión ${copia.version} de «${copia.nombre}».`);
        this.cargar();
      },
      error: (error: unknown) => {
        this.notificaciones.error(mensajeError(error, 'No se pudo duplicar el cuestionario.'));
      },
    });
  }

  private cambiarEstado(id: number, estado: CuestionarioEstado): void {
    this.api.cambiarEstadoCuestionario(id, estado).subscribe({
      next: (actualizado) => {
        this.notificaciones.success(`Estado actualizado a ${etiquetaEstado(actualizado.estado)}.`);
        this.cargar();
      },
      error: (error: unknown) => {
        this.notificaciones.error(mensajeError(error, 'No se pudo cambiar el estado del cuestionario.'));
      },
    });
  }
}
