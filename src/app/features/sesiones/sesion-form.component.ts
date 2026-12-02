import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { CatalogosService } from '../../core/data/catalogos.service';
import { CuestionariosService } from '../../core/data/cuestionarios.service';
import { SesionesService } from '../../core/data/sesiones.service';
import { Grupo } from '../../core/models/domain.models';
import { NotificationService } from '../../core/services/notification.service';
import { LoaderComponent } from '../../shared/components/loader.component';
import { fechaHora, validarPeriodo } from './sesiones.helpers';

type FormularioSesion = FormGroup<{
  id_grupo: FormControl<number>;
  id_cuestionario: FormControl<number>;
  inicioFecha: FormControl<string>;
  inicioHora: FormControl<string>;
  finFecha: FormControl<string>;
  finHora: FormControl<string>;
}>;

@Component({
  selector: 'app-sesion-form',
  imports: [ReactiveFormsModule, RouterLink, LoaderComponent],
  template: `
    <header class="page-header">
      <div>
        <h1>Nueva sesión de evaluación</h1>
        <p>La sesión abre la encuesta de todos los profesores del grupo durante el horario indicado.</p>
      </div>
      <a class="btn btn--ghost" routerLink="/app/sesiones">Volver al listado</a>
    </header>

    @if (cargando()) {
      <app-loader label="Cargando grupos y cuestionarios…" />
    } @else {
      <form class="card" [formGroup]="form" (ngSubmit)="enviar()" novalidate>
        <h2>Grupo y cuestionario</h2>
        <div class="grid grid--2">
          <div class="field">
            <label for="sesion-grupo">Grupo</label>
            <select id="sesion-grupo" formControlName="id_grupo">
              <option [ngValue]="0">Selecciona un grupo</option>
              @for (grupo of grupos(); track grupo.id_grupo) {
                <option [ngValue]="grupo.id_grupo">{{ grupo.clave }} · {{ grupo.num_alumnos }} alumnos</option>
              }
            </select>
          </div>

          <div class="field">
            <label for="sesion-cuestionario">Cuestionario</label>
            <select id="sesion-cuestionario" formControlName="id_cuestionario">
              <option [ngValue]="0">Selecciona un cuestionario</option>
              @for (cuestionario of cuestionarios(); track cuestionario.id_cuestionario) {
                <option [ngValue]="cuestionario.id_cuestionario">
                  {{ cuestionario.nombre }} · versión {{ cuestionario.version }}
                </option>
              }
            </select>
          </div>
        </div>

        @if (!cuestionarios().length) {
          <p class="notice notice--warning">
            No hay un cuestionario activo. Activa uno en la sección Cuestionarios antes de crear sesiones.
          </p>
        }

        <h2>Horario de la ventana</h2>
        <div class="grid grid--4">
          <div class="field">
            <label for="sesion-inicio-fecha">Fecha de inicio</label>
            <input id="sesion-inicio-fecha" type="date" formControlName="inicioFecha" />
          </div>
          <div class="field">
            <label for="sesion-inicio-hora">Hora de inicio</label>
            <input id="sesion-inicio-hora" type="time" formControlName="inicioHora" />
          </div>
          <div class="field">
            <label for="sesion-fin-fecha">Fecha de fin</label>
            <input id="sesion-fin-fecha" type="date" formControlName="finFecha" />
          </div>
          <div class="field">
            <label for="sesion-fin-hora">Hora de fin</label>
            <input id="sesion-fin-hora" type="time" formControlName="finHora" />
          </div>
        </div>

        @if (form.hasError('periodoInvalido')) {
          <p class="notice notice--warning">La fecha y hora de fin deben ser posteriores a las de inicio.</p>
        }
        @if (error()) {
          <p class="notice notice--danger" role="alert">{{ error() }}</p>
        }

        <div class="acciones">
          <a class="btn btn--ghost" routerLink="/app/sesiones">Cancelar</a>
          <button type="submit" class="btn" [disabled]="guardando()">
            {{ guardando() ? 'Creando…' : 'Crear sesión' }}
          </button>
        </div>
      </form>
    }
  `,
  styles: [
    `
      h2 { font-size: 18px; margin: 0 0 16px; }
      h2 + .grid { margin-bottom: 24px; }
      .acciones { display: flex; justify-content: flex-end; gap: 12px; margin-top: 8px; }
      @media (max-width: 700px) { .acciones { flex-direction: column-reverse; } }
    `,
  ],
})
export class SesionFormComponent implements OnInit {
  private readonly sesiones = inject(SesionesService);
  private readonly catalogos = inject(CatalogosService);
  private readonly cuestionariosServicio = inject(CuestionariosService);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationService);

  readonly grupos = signal<Grupo[]>([]);
  readonly cuestionarios = signal<{ id_cuestionario: number; nombre: string; version: number }[]>([]);
  readonly cargando = signal(true);
  readonly guardando = signal(false);
  readonly error = signal('');

  readonly hayCuestionario = computed(() => this.cuestionarios().length > 0);

  readonly form: FormularioSesion = new FormGroup(
    {
      id_grupo: new FormControl(0, { nonNullable: true, validators: [Validators.min(1)] }),
      id_cuestionario: new FormControl(0, { nonNullable: true, validators: [Validators.min(1)] }),
      inicioFecha: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
      inicioHora: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
      finFecha: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
      finHora: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    },
    { validators: validarPeriodo },
  );

  ngOnInit(): void {
    this.form.patchValue(this.periodoInicial());
    void this.cargar();
  }

  private periodoInicial(): {
    inicioFecha: string;
    inicioHora: string;
    finFecha: string;
    finHora: string;
  } {
    const ahora = new Date();
    const fin = new Date(ahora.getTime() + 60 * 60 * 1000);
    return {
      inicioFecha: this.fechaLocal(ahora),
      inicioHora: this.horaLocal(ahora),
      finFecha: this.fechaLocal(fin),
      finHora: this.horaLocal(fin),
    };
  }

  private fechaLocal(fecha: Date): string {
    const mes = `${fecha.getMonth() + 1}`.padStart(2, '0');
    const dia = `${fecha.getDate()}`.padStart(2, '0');
    return `${fecha.getFullYear()}-${mes}-${dia}`;
  }

  private horaLocal(fecha: Date): string {
    const horas = `${fecha.getHours()}`.padStart(2, '0');
    const minutos = `${fecha.getMinutes()}`.padStart(2, '0');
    return `${horas}:${minutos}`;
  }

  private async cargar(): Promise<void> {
    this.cargando.set(true);
    this.error.set('');
    try {
      const [grupos, cuestionarios] = await Promise.all([
        this.catalogos.grupos(false),
        this.cuestionariosServicio.listar('activo'),
      ]);
      this.grupos.set(grupos);
      this.cuestionarios.set(
        cuestionarios.map((cuestionario) => ({
          id_cuestionario: cuestionario.id_cuestionario,
          nombre: cuestionario.nombre,
          version: cuestionario.version,
        })),
      );
      const activo = cuestionarios[0];
      if (activo) {
        this.form.controls.id_cuestionario.setValue(activo.id_cuestionario);
      }
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'No fue posible cargar los catálogos.');
    } finally {
      this.cargando.set(false);
    }
  }

  async enviar(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.error.set('Selecciona el grupo, el cuestionario y un horario válido.');
      return;
    }

    const valores = this.form.getRawValue();
    const inicio = new Date(fechaHora(valores.inicioFecha, valores.inicioHora));
    const fin = new Date(fechaHora(valores.finFecha, valores.finHora));

    this.guardando.set(true);
    this.error.set('');
    try {
      const id = await this.sesiones.crear({
        id_grupo: valores.id_grupo,
        id_cuestionario: valores.id_cuestionario,
        inicio: inicio.toISOString(),
        fin: fin.toISOString(),
      });
      this.notifications.success('La sesión se creó correctamente.');
      await this.router.navigate(['/app/sesiones', id]);
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'No fue posible crear la sesión.');
    } finally {
      this.guardando.set(false);
    }
  }
}
