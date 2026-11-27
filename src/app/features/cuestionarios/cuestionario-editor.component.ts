import { Component, inject, OnInit, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormArray,
  FormBuilder,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { map, switchMap } from 'rxjs';
import { CUESTIONARIOS_API } from '../../core/api/api.tokens';
import {
  Cuestionario,
  CuestionarioEstado,
  CuestionarioInput,
  Pregunta,
  PreguntaInput,
} from '../../core/models/domain.models';
import { NotificationService } from '../../core/services/notification.service';
import { LoaderComponent } from '../../shared/components/loader.component';
import { CuestionarioPreviewComponent } from './cuestionario-preview.component';
import {
  ESTADOS_CUESTIONARIO,
  etiquetaEstado,
  idDesdeRuta,
  mensajeError,
} from './cuestionarios.utils';

type PreguntaForm = FormGroup<{
  id: FormControl<number>;
  texto: FormControl<string>;
}>;

function validarTextoPregunta(control: AbstractControl): ValidationErrors | null {
  const valor = control.value;
  return typeof valor === 'string' && valor.trim().length > 0 ? null : { textoVacio: true };
}

function validarVersion(control: AbstractControl): ValidationErrors | null {
  const valor = control.value;
  return typeof valor === 'number' && Number.isInteger(valor) && valor >= 1
    ? null
    : { versionInvalida: true };
}

function validarPreguntasUnicas(control: AbstractControl): ValidationErrors | null {
  const grupos = (control as FormArray<PreguntaForm>).controls;
  const conteos = new Map<string, number>();
  for (const grupo of grupos) {
    const valor = grupo.controls.texto.value;
    const clave = valor.trim().toLocaleLowerCase('es');
    if (clave) {
      conteos.set(clave, (conteos.get(clave) ?? 0) + 1);
    }
  }
  let hayDuplicados = false;
  for (const grupo of grupos) {
    const texto = grupo.controls.texto;
    const clave = texto.value.trim().toLocaleLowerCase('es');
    const errores = { ...(texto.errors ?? {}) };
    if (clave && (conteos.get(clave) ?? 0) > 1) {
      errores['duplicado'] = true;
      hayDuplicados = true;
    } else {
      delete errores['duplicado'];
    }
    texto.setErrors(Object.keys(errores).length > 0 ? errores : null, { emitEvent: false });
  }
  return hayDuplicados ? { duplicados: true } : null;
}

@Component({
  selector: 'app-cuestionario-editor',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, LoaderComponent, CuestionarioPreviewComponent],
  template: `
    <header class="cabecera">
      <div>
        <h1>{{ id() === null ? 'Nuevo cuestionario' : 'Editar cuestionario' }}</h1>
        <p>Define el nombre, la versión y las preguntas de la evaluación.</p>
      </div>
      <a class="btn btn--claro" routerLink="/app/cuestionarios">Volver al listado</a>
    </header>

    @if (cargando()) {
      <app-loader label="Cargando cuestionario…" />
    } @else {
      @if (bloqueado()) {
        <p class="notice notice--warning" role="status">
          Este cuestionario ya fue usado en una sesión. Sus preguntas no pueden modificarse; solo puedes duplicarlo
          para crear una nueva versión.
        </p>
      }

      <form class="card editor" [formGroup]="form" (ngSubmit)="guardar()" novalidate>
        <div class="grid grid--2">
          <div class="field">
            <label for="nombre-cuestionario">Nombre</label>
            <input
              id="nombre-cuestionario"
              formControlName="nombre"
              maxlength="100"
              placeholder="Ej. Evaluación docente general"
            />
            @if (form.controls.nombre.touched && form.controls.nombre.invalid) {
              <p class="field-error">Escribe un nombre para el cuestionario.</p>
            }
          </div>
          <div class="field">
            <label for="version-cuestionario">Versión</label>
            <input id="version-cuestionario" type="number" min="1" step="1" formControlName="version" />
            @if (form.controls.version.invalid) {
              <p class="field-error">La versión debe ser un entero mayor o igual a 1.</p>
            }
          </div>
          <div class="field">
            <label for="estado-cuestionario">Estado</label>
            <select id="estado-cuestionario" formControlName="estado">
              @for (estado of estados; track estado) {
                <option [value]="estado">{{ etiquetaEstado(estado) }}</option>
              }
            </select>
          </div>
        </div>

        <hr />

        <div class="editor__cabecera">
          <div>
            <h2>Preguntas ({{ cantidad }})</h2>
            <p class="field-hint">Se numeran automáticamente como P1 a P{{ cantidad }}.</p>
          </div>
          <button
            type="button"
            class="btn btn--ghost"
            (click)="agregarPregunta()"
            [disabled]="bloqueado() || guardando()"
          >
            Agregar pregunta
          </button>
        </div>
        <p class="field-hint">
          El texto es obligatorio, tiene un máximo de 300 caracteres y no puede repetirse. Usa Subir y Bajar para
          reordenar; ambos botones se pueden activar con el teclado.
        </p>

        <ol class="preguntas" formArrayName="preguntas">
          @for (grupo of form.controls.preguntas.controls; track grupo.controls.id.value; let i = $index) {
            @let control = grupo.controls.texto;
            <li class="pregunta" [formGroupName]="i">
              <div class="pregunta__cabecera">
                <span class="badge badge--info">P{{ i + 1 }}</span>
                <div class="pregunta__acciones">
                  <button
                    type="button"
                    class="btn btn--ghost btn--sm"
                    [disabled]="bloqueado() || i === 0"
                    [attr.aria-label]="'Subir pregunta P' + (i + 1)"
                    (click)="subir(i)"
                  >
                    ↑ Subir
                  </button>
                  <button
                    type="button"
                    class="btn btn--ghost btn--sm"
                    [disabled]="bloqueado() || i === cantidad - 1"
                    [attr.aria-label]="'Bajar pregunta P' + (i + 1)"
                    (click)="bajar(i)"
                  >
                    ↓ Bajar
                  </button>
                  <button
                    type="button"
                    class="btn btn--ghost btn--sm btn--danger-text"
                    [disabled]="bloqueado()"
                    [attr.aria-label]="'Quitar pregunta P' + (i + 1)"
                    (click)="quitar(i)"
                  >
                    Quitar
                  </button>
                </div>
              </div>
              <div class="field">
                <label [for]="'texto-pregunta-' + i">Texto de la pregunta P{{ i + 1 }}</label>
                <textarea
                  [id]="'texto-pregunta-' + i"
                  [formControl]="control"
                  maxlength="300"
                  rows="2"
                  placeholder="Escribe la pregunta que verá el alumno"
                ></textarea>
                @if (control.touched && (control.hasError('required') || control.hasError('textoVacio'))) {
                  <p class="field-error">Escribe el texto de la pregunta.</p>
                } @else if (control.hasError('maxlength')) {
                  <p class="field-error">El texto no puede superar los 300 caracteres.</p>
                } @else if (control.hasError('duplicado')) {
                  <p class="field-error">Esta pregunta ya aparece otra vez en el cuestionario.</p>
                }
                <p class="field-hint">{{ control.value.length }}/300 caracteres</p>
              </div>
            </li>
          } @empty {
            <li class="notice">Aún no hay preguntas. Agrega la primera para continuar.</li>
          }
        </ol>

        <div class="editor__acciones">
          @if (bloqueado()) {
            <button type="button" class="btn" (click)="duplicar()" [disabled]="guardando()">
              {{ guardando() ? 'Duplicando…' : 'Duplicar como nueva versión' }}
            </button>
          } @else {
            <button type="submit" class="btn" [disabled]="form.invalid || guardando()">
              {{ guardando() ? 'Guardando…' : 'Guardar cuestionario' }}
            </button>
          }
          <a class="btn btn--ghost" routerLink="/app/cuestionarios">Cancelar</a>
        </div>
      </form>

      <section class="card" aria-label="Vista previa del cuestionario">
        <h2>Vista previa</h2>
        <p class="field-hint">Así verá el alumno la leyenda de preguntas.</p>
        <app-cuestionario-preview [preguntas]="preguntasPreview()" />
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
      .editor { display: grid; gap: 1rem; }
      .editor hr { width: 100%; border: 0; border-top: 1px solid var(--border); margin: 0.25rem 0; }
      .editor__cabecera { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.75rem; }
      .editor__cabecera h2, .editor__cabecera p { margin-bottom: 0.2rem; }
      .preguntas { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.85rem; }
      .pregunta { border: 1px solid var(--border); border-radius: var(--radius-sm); padding: 0.9rem; background: var(--surface-alt); display: grid; gap: 0.7rem; }
      .pregunta__cabecera { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.5rem; }
      .pregunta__acciones { display: flex; flex-wrap: wrap; gap: 0.35rem; }
      .editor__acciones { display: flex; flex-wrap: wrap; gap: 0.75rem; border-top: 1px solid var(--border); padding-top: 1rem; }

      @media (max-width: 640px) {
        .cabecera { align-items: flex-start; }
        .cabecera .btn { width: 100%; }
        .pregunta__acciones .btn { min-height: 44px; }
      }
    `,
  ],
})
export class CuestionarioEditorComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(CUESTIONARIOS_API);
  private readonly notificaciones = inject(NotificationService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private contadorPreguntas = -1;

  readonly estados = ESTADOS_CUESTIONARIO;
  readonly id = signal<number | null>(null);
  readonly cargando = signal(false);
  readonly guardando = signal(false);
  readonly bloqueado = signal(false);

  readonly form = this.fb.nonNullable.group({
    nombre: this.fb.nonNullable.control('', [Validators.required, Validators.maxLength(100)]),
    version: this.fb.nonNullable.control(1, [validarVersion]),
    estado: this.fb.nonNullable.control<CuestionarioEstado>('BORRADOR'),
    preguntas: this.fb.array<PreguntaForm>([], [validarPreguntasUnicas]),
  });

  readonly preguntasPreview = toSignal(
    this.form.controls.preguntas.valueChanges.pipe(map(() => this.construirPreguntasPreview())),
    { initialValue: [] as Pregunta[] },
  );

  get cantidad(): number {
    return this.form.controls.preguntas.length;
  }

  ngOnInit(): void {
    const valor = this.route.snapshot.paramMap.get('id');
    if (valor === null) {
      return;
    }
    const id = idDesdeRuta(valor);
    if (id === null) {
      this.notificaciones.error('El identificador del cuestionario no es válido.');
      void this.router.navigate(['/app/cuestionarios']);
      return;
    }
    this.id.set(id);
    this.cargando.set(true);
    this.api.obtenerCuestionario(id).subscribe({
      next: (cuestionario) => {
        this.form.patchValue({
          nombre: cuestionario.nombre,
          version: cuestionario.version,
          estado: cuestionario.estado,
        });
        this.form.controls.preguntas.clear();
        for (const pregunta of cuestionario.preguntas) {
          this.form.controls.preguntas.push(this.crearPreguntaForm(pregunta.id, pregunta.texto));
        }
        this.form.markAsPristine();
        this.form.markAsUntouched();
        if (cuestionario.usadoEnSesion) {
          this.bloquear();
        }
        this.cargando.set(false);
      },
      error: (error: unknown) => {
        this.cargando.set(false);
        this.notificaciones.error(mensajeError(error, 'No se pudo cargar el cuestionario.'));
        void this.router.navigate(['/app/cuestionarios']);
      },
    });
  }

  etiquetaEstado(estado: CuestionarioEstado): string {
    return etiquetaEstado(estado);
  }

  agregarPregunta(): void {
    if (this.bloqueado() || this.guardando()) {
      return;
    }
    this.form.controls.preguntas.push(this.crearPreguntaForm(this.contadorPreguntas, ''));
    this.contadorPreguntas -= 1;
    this.form.controls.preguntas.markAsDirty();
  }

  quitar(indice: number): void {
    if (this.bloqueado() || indice < 0 || indice >= this.cantidad) {
      return;
    }
    this.form.controls.preguntas.removeAt(indice);
    this.form.controls.preguntas.markAsDirty();
  }

  subir(indice: number): void {
    if (!this.bloqueado() && indice > 0) {
      this.mover(indice, indice - 1);
    }
  }

  bajar(indice: number): void {
    if (!this.bloqueado() && indice < this.cantidad - 1) {
      this.mover(indice, indice + 1);
    }
  }

  guardar(): void {
    if (this.bloqueado() || this.guardando()) {
      return;
    }
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.notificaciones.warning('Revisa los campos marcados antes de guardar.');
      return;
    }

    const valores = this.form.getRawValue();
    const input: CuestionarioInput = {
      nombre: valores.nombre.trim(),
      version: valores.version,
      estado: valores.estado,
    };
    const preguntas: PreguntaInput[] = valores.preguntas.map((pregunta, indice) => ({
      texto: pregunta.texto.trim(),
      orden: indice + 1,
    }));
    const id = this.id();
    const operacion =
      id === null
        ? this.api.crearCuestionario(input).pipe(
            switchMap((creado) => this.api.guardarCuestionario(creado.id, input, preguntas)),
          )
        : this.api.guardarCuestionario(id, input, preguntas);

    this.guardando.set(true);
    operacion.subscribe({
      next: () => {
        this.guardando.set(false);
        this.notificaciones.success('El cuestionario se guardó correctamente.');
        void this.router.navigate(['/app/cuestionarios']);
      },
      error: (error: unknown) => {
        this.guardando.set(false);
        this.notificaciones.error(mensajeError(error, 'No se pudo guardar el cuestionario.'));
      },
    });
  }

  duplicar(): void {
    const id = this.id();
    if (id === null || this.guardando()) {
      return;
    }
    this.guardando.set(true);
    this.api.duplicarCuestionario(id).subscribe({
      next: (copia: Cuestionario) => {
        this.guardando.set(false);
        this.notificaciones.success(`Se creó la versión ${copia.version}. Puedes editarla ahora.`);
        void this.router.navigate(['/app/cuestionarios', copia.id, 'editar']);
      },
      error: (error: unknown) => {
        this.guardando.set(false);
        this.notificaciones.error(mensajeError(error, 'No se pudo duplicar el cuestionario.'));
      },
    });
  }

  private crearPreguntaForm(id: number, texto: string): PreguntaForm {
    return this.fb.nonNullable.group({
      id: this.fb.nonNullable.control(id),
      texto: this.fb.nonNullable.control(texto, [
        Validators.required,
        Validators.maxLength(300),
        validarTextoPregunta,
      ]),
    });
  }

  private bloquear(): void {
    this.bloqueado.set(true);
    this.form.disable({ emitEvent: false });
  }

  private mover(origen: number, destino: number): void {
    const preguntas = this.form.controls.preguntas;
    if (origen < 0 || origen >= this.cantidad || destino < 0 || destino >= this.cantidad || origen === destino) {
      return;
    }
    const grupo = preguntas.at(origen);
    if (!grupo) {
      return;
    }
    preguntas.removeAt(origen);
    preguntas.insert(destino, grupo);
    preguntas.markAsDirty();
  }

  private construirPreguntasPreview(): Pregunta[] {
    return this.form.controls.preguntas.getRawValue().map((pregunta, indice) => ({
      id: pregunta.id,
      codigo: `P${indice + 1}`,
      texto: pregunta.texto.trim(),
      orden: indice + 1,
    }));
  }
}
