import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CuestionariosService } from '../../core/data/cuestionarios.service';
import { CuestionarioEstado, PreguntaInput } from '../../core/models/domain.models';
import { NotificationService } from '../../core/services/notification.service';
import { LoaderComponent } from '../../shared/components/loader.component';

@Component({
  selector: 'app-cuestionario-editor',
  imports: [ReactiveFormsModule, RouterLink, LoaderComponent],
  template: `
    <header class="page-header">
      <div>
        <h1>{{ id() ? 'Editar cuestionario' : 'Nuevo cuestionario' }}</h1>
        <p>Las preguntas se numeran automáticamente (P1, P2, …) y se evalúan de 1 a 10.</p>
      </div>
      <a class="btn btn--ghost" routerLink="/app/cuestionarios">Volver al listado</a>
    </header>

    @if (cargando()) {
      <app-loader label="Cargando cuestionario…" />
    } @else {
      <form [formGroup]="form" (ngSubmit)="guardar()" novalidate>
        <section class="card">
          <h2>Datos generales</h2>
          <div class="grid grid--3">
            <div class="field">
              <label for="cuestionario-nombre">Nombre</label>
              <input id="cuestionario-nombre" formControlName="nombre" maxlength="120" />
              @if (form.controls.nombre.touched && form.controls.nombre.invalid) {
                <p class="field-error">Escribe el nombre del cuestionario.</p>
              }
            </div>
            <div class="field">
              <label for="cuestionario-version">Versión</label>
              <input id="cuestionario-version" type="number" min="1" formControlName="version" />
            </div>
            <div class="field">
              <label for="cuestionario-estado">Estado</label>
              <select id="cuestionario-estado" formControlName="estado">
                <option value="borrador">Borrador</option>
                <option value="activo">Activo</option>
                <option value="archivado">Archivado</option>
              </select>
            </div>
          </div>
        </section>

        <section class="card">
          <div class="preguntas-cabecera">
            <h2>Preguntas</h2>
            <button type="button" class="btn btn--ghost" (click)="agregarPregunta()">Agregar pregunta</button>
          </div>

          <div class="preguntas" formArrayName="preguntas">
            @for (control of preguntas.controls; track control; let i = $index) {
              <div class="pregunta">
                <span class="pregunta__numero">P{{ i + 1 }}</span>
                <input
                  [formControlName]="i"
                  maxlength="300"
                  [attr.aria-label]="'Texto de la pregunta ' + (i + 1)"
                  placeholder="Escribe el texto de la pregunta"
                />
                <button
                  type="button"
                  class="btn btn--ghost btn--sm"
                  (click)="mover(i, -1)"
                  [disabled]="i === 0"
                  [attr.aria-label]="'Subir la pregunta ' + (i + 1)"
                >
                  ↑
                </button>
                <button
                  type="button"
                  class="btn btn--ghost btn--sm"
                  (click)="mover(i, 1)"
                  [disabled]="i === preguntas.length - 1"
                  [attr.aria-label]="'Bajar la pregunta ' + (i + 1)"
                >
                  ↓
                </button>
                <button
                  type="button"
                  class="btn btn--ghost btn--sm btn--danger-text"
                  (click)="quitarPregunta(i)"
                  [disabled]="preguntas.length === 1"
                  [attr.aria-label]="'Eliminar la pregunta ' + (i + 1)"
                >
                  Eliminar
                </button>
              </div>
            }
          </div>
        </section>

        @if (soloLectura()) {
          <p class="notice notice--warning">Esta versión está en solo lectura ({{form.controls.estado.value}}). Crea una nueva versión desde el listado para editar.</p>
        }
        @if (error()) {
          <p class="notice notice--danger" role="alert">{{ error() }}</p>
        }

        <div class="acciones">
          <a class="btn btn--ghost" routerLink="/app/cuestionarios">Cancelar</a>
          <button type="submit" class="btn" [disabled]="guardando() || soloLectura()">
            {{ guardando() ? 'Guardando…' : 'Guardar cuestionario' }}
          </button>
        </div>
      </form>
    }
  `,
  styles: [
    `
      h2 { font-size: 18px; margin: 0 0 16px; }
      .preguntas-cabecera { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 16px; }
      .preguntas-cabecera h2 { margin: 0; }
      .preguntas { display: grid; gap: 10px; }
      .pregunta { display: grid; grid-template-columns: 3rem 1fr auto auto auto; align-items: center; gap: 8px; }
      .pregunta__numero { font-weight: 700; color: var(--primary); }
      .pregunta input { min-height: 44px; }
      .acciones { display: flex; justify-content: flex-end; gap: 12px; margin-top: 8px; }
      @media (max-width: 700px) {
        .pregunta { grid-template-columns: 2.5rem 1fr; }
        .acciones { flex-direction: column-reverse; }
      }
    `,
  ],
})
export class CuestionarioEditorComponent implements OnInit {
  private readonly servicio = inject(CuestionariosService);
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly notifications = inject(NotificationService);

  readonly id = signal<number | null>(null);
  readonly cargando = signal(false);
  readonly guardando = signal(false);
  readonly error = signal('');
  readonly soloLectura = signal(false);

  readonly form = this.fb.nonNullable.group({
    nombre: ['', [Validators.required, Validators.maxLength(120)]],
    version: [1, [Validators.required, Validators.min(1)]],
    estado: ['borrador' as CuestionarioEstado, [Validators.required]],
    preguntas: this.fb.nonNullable.array([this.fb.nonNullable.control('', Validators.required)]),
  });

  get preguntas() {
    return this.form.controls.preguntas;
  }

  ngOnInit(): void {
    const parametro = this.route.snapshot.paramMap.get('id');
    if (!parametro) {
      return;
    }
    const id = Number(parametro);
    if (!Number.isInteger(id) || id <= 0) {
      void this.router.navigate(['/app/cuestionarios']);
      return;
    }
    this.id.set(id);
    void this.cargar(id);
  }

  private async cargar(id: number): Promise<void> {
    this.cargando.set(true);
    try {
      const cuestionario = await this.servicio.obtener(id);
      this.form.patchValue({
        nombre: cuestionario.nombre,
        version: cuestionario.version,
        estado: cuestionario.estado,
      });
      this.soloLectura.set(cuestionario.estado !== 'borrador');
      this.preguntas.clear();
      const textos = [...(cuestionario.preguntas ?? [])].sort((a, b) => a.numero - b.numero);
      for (const pregunta of textos) {
        this.preguntas.push(this.fb.nonNullable.control(pregunta.texto, Validators.required));
      }
      if (this.preguntas.length === 0) {
        this.agregarPregunta();
      }
      if (this.soloLectura()) { this.form.disable(); }
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'No fue posible cargar el cuestionario.');
    } finally {
      this.cargando.set(false);
    }
  }

  agregarPregunta(): void {
    this.preguntas.push(this.fb.nonNullable.control('', Validators.required));
  }

  quitarPregunta(indice: number): void {
    if (this.preguntas.length > 1) {
      this.preguntas.removeAt(indice);
    }
  }

  mover(indice: number, delta: number): void {
    const destino = indice + delta;
    if (destino < 0 || destino >= this.preguntas.length) {
      return;
    }
    const control = this.preguntas.at(indice);
    this.preguntas.removeAt(indice);
    this.preguntas.insert(destino, control);
  }

  async guardar(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.error.set('Completa el nombre y el texto de todas las preguntas.');
      return;
    }

    const textos = this.preguntas.controls.map((control) => control.getRawValue().trim());
    if (textos.some((texto) => texto.length === 0)) {
      this.error.set('Ninguna pregunta puede quedar vacía.');
      return;
    }
    if (new Set(textos.map((texto) => texto.toLowerCase())).size !== textos.length) {
      this.error.set('Hay preguntas repetidas.');
      return;
    }

    const valores = this.form.getRawValue();
    const preguntas: PreguntaInput[] = textos.map((texto, indice) => ({ numero: indice + 1, texto }));
    const datos = {
      nombre: valores.nombre,
      version: valores.version,
      estado: valores.estado,
      preguntas,
    };

    this.guardando.set(true);
    this.error.set('');
    try {
      const id = this.id();
      if (id) {
        await this.servicio.actualizar(id, datos);
        this.notifications.success('Cuestionario actualizado.');
      } else {
        await this.servicio.crear(datos);
        this.notifications.success('Cuestionario creado.');
      }
      await this.router.navigate(['/app/cuestionarios']);
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'No fue posible guardar el cuestionario.');
    } finally {
      this.guardando.set(false);
    }
  }
}
