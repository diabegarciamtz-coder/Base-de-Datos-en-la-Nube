import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CuestionariosService } from '../../core/data/cuestionarios.service';
import { Cuestionario } from '../../core/models/domain.models';
import { NotificationService } from '../../core/services/notification.service';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';
import { LoaderComponent } from '../../shared/components/loader.component';

@Component({
  selector: 'app-cuestionario-list',
  imports: [RouterLink, LoaderComponent, ConfirmDialogComponent],
  template: `
    <header class="page-header">
      <div>
        <h1>Cuestionarios</h1>
        <p>Solo el cuestionario activo se usa al crear una nueva sesión de evaluación.</p>
      </div>
      <a class="btn" routerLink="/app/cuestionarios/nuevo">Nuevo cuestionario</a>
    </header>

    @if (error()) {
      <p class="notice notice--danger" role="alert">{{ error() }}</p>
    }

    @if (cargando()) {
      <app-loader label="Cargando cuestionarios…" />
    } @else {
      <section class="card card--flush">
        <table class="data-table">
          <caption class="sr-only">Cuestionarios registrados</caption>
          <thead>
            <tr>
              <th>Cuestionario</th>
              <th>Versión</th>
              <th>Preguntas</th>
              <th>Estado</th>
              <th class="acciones">Acciones</th>
            </tr>
          </thead>
          <tbody>
            @for (cuestionario of cuestionarios(); track cuestionario.id_cuestionario) {
              <tr>
                <td>{{ cuestionario.nombre }}</td>
                <td>{{ cuestionario.version }}</td>
                <td>{{ cuestionario.preguntas?.length ?? 0 }}</td>
                <td>
                  <span
                    class="badge"
                    [class.badge--success]="cuestionario.estado === 'activo'"
                    [class.badge--warning]="cuestionario.estado === 'borrador'"
                  >
                    {{ cuestionario.estado }}
                  </span>
                </td>
                <td class="acciones">
                  @if (cuestionario.estado !== 'activo') {
                    <button type="button" class="btn btn--ghost btn--sm" (click)="activar(cuestionario)">
                      Activar
                    </button>
                  }
                  @if (cuestionario.estado !== 'archivado') {
                    <button type="button" class="btn btn--ghost btn--sm" (click)="archivar(cuestionario)">
                      Archivar
                    </button>
                  }
                  @if (cuestionario.estado === 'activo') {
                    <button type="button" class="btn btn--ghost btn--sm" (click)="nuevaVersion(cuestionario)">Nueva versión</button>
                  }
                  <a class="btn btn--ghost btn--sm" [routerLink]="['/app/cuestionarios', cuestionario.id_cuestionario, 'editar']">
                    {{ cuestionario.estado === 'borrador' ? 'Editar' : 'Ver' }}
                  </a>
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="5" class="empty-state">Aún no hay cuestionarios registrados.</td>
              </tr>
            }
          </tbody>
        </table>
      </section>
    }

    <app-confirm-dialog
      [visible]="pendiente() !== null"
      [title]="accion() === 'activar' ? 'Activar cuestionario' : 'Archivar cuestionario'"
      [message]="mensajeConfirmacion()"
      [confirmLabel]="accion() === 'activar' ? 'Sí, activar' : 'Sí, archivar'"
      [danger]="accion() === 'archivar'"
      id="cuestionario-estado"
      (confirmed)="confirmar()"
      (cancelled)="cancelar()"
    />
  `,
  styles: [
    `
      .acciones { text-align: right; white-space: nowrap; }
      .acciones .btn { margin-left: 4px; }
      .sr-only {
        position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px;
        overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0;
      }
      @media (max-width: 700px) {
        .acciones { text-align: left; }
        .acciones .btn { margin: 0 4px 4px 0; }
      }
    `,
  ],
})
export class CuestionarioListComponent implements OnInit {
  private readonly servicio = inject(CuestionariosService);
  private readonly notifications = inject(NotificationService);

  readonly cuestionarios = signal<Cuestionario[]>([]);
  readonly cargando = signal(true);
  readonly error = signal('');
  readonly pendiente = signal<Cuestionario | null>(null);
  readonly accion = signal<'activar' | 'archivar'>('activar');

  ngOnInit(): void {
    void this.cargar();
  }

  async cargar(): Promise<void> {
    this.cargando.set(true);
    this.error.set('');
    try {
      this.cuestionarios.set(await this.servicio.listar());
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'No fue posible cargar los cuestionarios.');
    } finally {
      this.cargando.set(false);
    }
  }

  activar(cuestionario: Cuestionario): void {
    this.pendiente.set(cuestionario);
    this.accion.set('activar');
  }

  archivar(cuestionario: Cuestionario): void {
    this.pendiente.set(cuestionario);
    this.accion.set('archivar');
  }

  mensajeConfirmacion(): string {
    const cuestionario = this.pendiente();
    if (!cuestionario) {
      return '';
    }
    return this.accion() === 'activar'
      ? `El cuestionario "${cuestionario.nombre}" pasará a ser el vigente. Las sesiones se crean siempre con el cuestionario activo.`
      : `El cuestionario "${cuestionario.nombre}" dejará de estar disponible para nuevas sesiones.`;
  }

  cancelar(): void {
    this.pendiente.set(null);
  }

  async confirmar(): Promise<void> {
    const cuestionario = this.pendiente();
    if (!cuestionario) {
      return;
    }
    const estado = this.accion() === 'activar' ? 'activo' : 'archivado';
    this.pendiente.set(null);
    try {
      await this.servicio.cambiarEstado(cuestionario.id_cuestionario, estado);
      this.notifications.success('Estado del cuestionario actualizado.');
      await this.cargar();
    } catch (error) {
      this.notifications.error(error instanceof Error ? error.message : 'No fue posible actualizar el cuestionario.');
    }
  }

  async nuevaVersion(base: Cuestionario): Promise<void> {
    try {
      const todas = await this.servicio.listar();
      const maxV = Math.max(...todas.map(c => c.version || 1), base.version);
      await this.servicio.crear({
        nombre: base.nombre,
        version: maxV + 1,
        estado: 'borrador',
        preguntas: (base.preguntas || []).map(p => ({ numero: p.numero, texto: p.texto })),
      });
      this.notifications.success('Nueva versión en borrador creada.');
      await this.cargar();
    } catch (error) {
      this.notifications.error(error instanceof Error ? error.message : 'No fue posible crear la nueva versión.');
    }
  }
}
