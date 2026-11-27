import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatToolbarModule } from '@angular/material/toolbar';
import { Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { CATALOGOS_API, CUESTIONARIOS_API, SESIONES_API } from '../../core/api/api.tokens';
import { SelectOption } from '../../core/models/api.models';
import {
  Cuestionario,
  Grupo,
  ImparticionDetalle,
  SesionLoteInput,
} from '../../core/models/domain.models';
import { NotificationService } from '../../core/services/notification.service';
import { crearRelojServidor, fechaHora, formatearHora, mensajeApi, validarPeriodo } from './sesiones.helpers';

type FormularioLote = FormGroup<{
  grupoId: FormControl<number | null>;
  cuestionarioId: FormControl<number | null>;
  inicioFecha: FormControl<string>;
  inicioHora: FormControl<string>;
  finFecha: FormControl<string>;
  finHora: FormControl<string>;
}>;

@Component({
  selector: 'app-sesion-lote-form',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatToolbarModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
  ],
  template: `
    <mat-toolbar class="cabecera">
      <span>Nueva sesión en lote</span>
      <span class="cabecera__espacio"></span>
      <a mat-stroked-button routerLink="/app/sesiones">Volver al listado</a>
    </mat-toolbar>

    <main class="contenido">
      <form class="card" [formGroup]="form" (ngSubmit)="enviar()" aria-label="Formulario de sesiones en lote">
        <p class="intro">
          Se creará una sesión por cada impartición activa del grupo, con el mismo cuestionario y horario.
        </p>

        <h2>Grupo y cuestionario</h2>
        <div class="grid grid--2">
          <mat-form-field appearance="outline">
            <mat-label>Grupo</mat-label>
            <mat-select formControlName="grupoId">
              <mat-option [value]="null">Selecciona un grupo</mat-option>
              @for (opcion of opcionesGrupo(); track opcion.value) {
                <mat-option [value]="opcion.value">{{ opcion.label }}</mat-option>
              }
            </mat-select>
            @if (form.controls.grupoId.hasError('required')) {
              <mat-error>Selecciona un grupo.</mat-error>
            }
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Cuestionario</mat-label>
            <mat-select formControlName="cuestionarioId">
              <mat-option [value]="null">Selecciona un cuestionario</mat-option>
              @for (opcion of opcionesCuestionario(); track opcion.value) {
                <mat-option [value]="opcion.value">{{ opcion.label }}</mat-option>
              }
            </mat-select>
            @if (form.controls.cuestionarioId.hasError('required')) {
              <mat-error>Selecciona un cuestionario.</mat-error>
            }
          </mat-form-field>
        </div>

        <h2>Horario de las sesiones</h2>
        <div class="grid grid--4">
          <mat-form-field appearance="outline">
            <mat-label>Fecha de inicio</mat-label>
            <input matInput type="date" formControlName="inicioFecha" />
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Hora de inicio</mat-label>
            <input matInput type="time" formControlName="inicioHora" />
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Fecha de fin</mat-label>
            <input matInput type="date" formControlName="finFecha" />
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Hora de fin</mat-label>
            <input matInput type="time" formControlName="finHora" />
          </mat-form-field>
        </div>

        <p class="reloj" aria-live="polite">Hora del servidor: {{ horaTexto() }}</p>
        <p class="notice notice--info">Sesiones a crear: {{ cantidadImparticiones() }}.</p>

        @if (form.hasError('periodoInvalido')) {
          <p class="notice notice--warning">La fecha y hora de fin deben ser posteriores a las de inicio.</p>
        }
        @if (error()) {
          <p class="notice notice--danger" role="alert">{{ error() }}</p>
        }
        @if (cargando()) {
          <p class="notice" role="status">Cargando catálogos…</p>
        }

        <div class="acciones">
          <button mat-flat-button type="submit" [disabled]="cargando() || guardando()">Crear sesiones</button>
        </div>
      </form>
    </main>
  `,
  styles: [
    `
      .cabecera { background: #1f3a5f; color: #fff; display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; }
      .cabecera__espacio { flex: 1 1 auto; }
      .contenido { max-width: 900px; margin: 0 auto; padding: 1.25rem; }
      h2 { font-size: 16px; margin: 1rem 0; }
      .intro { color: var(--text-muted); }
      .reloj { font-size: 13px; color: var(--text-muted); }
      .notice { margin-top: 0.75rem; }
      .acciones { display: flex; justify-content: flex-end; margin-top: 1rem; }
      @media (max-width: 600px) { .contenido { padding: 0.75rem; } }
    `,
  ],
})
export class SesionLoteFormComponent implements OnInit {
  private readonly api = inject(SESIONES_API);
  private readonly catalogosApi = inject(CATALOGOS_API);
  private readonly cuestionariosApi = inject(CUESTIONARIOS_API);
  private readonly notificacion = inject(NotificationService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly ahoraMs = crearRelojServidor(this.api, this.destroyRef);
  readonly form: FormularioLote = new FormGroup(
    {
      grupoId: new FormControl<number | null>(null, Validators.required),
      cuestionarioId: new FormControl<number | null>(null, Validators.required),
      inicioFecha: new FormControl('', { nonNullable: true, validators: Validators.required }),
      inicioHora: new FormControl('', { nonNullable: true, validators: Validators.required }),
      finFecha: new FormControl('', { nonNullable: true, validators: Validators.required }),
      finHora: new FormControl('', { nonNullable: true, validators: Validators.required }),
    },
    { validators: validarPeriodo },
  );

  readonly grupos = signal<Grupo[]>([]);
  readonly imparticiones = signal<ImparticionDetalle[]>([]);
  readonly cuestionarios = signal<Cuestionario[]>([]);
  readonly grupoSeleccionado = signal<number | null>(null);
  readonly cargando = signal(true);
  readonly guardando = signal(false);
  readonly error = signal('');

  readonly opcionesGrupo = computed(() =>
    this.grupos()
      .filter((grupo) => grupo.activo)
      .map<SelectOption>((grupo) => ({ value: grupo.id, label: `${grupo.clave} · ${grupo.nombre}` })),
  );

  readonly opcionesCuestionario = computed(() =>
    this.cuestionarios().map<SelectOption>((cuestionario) => ({
      value: cuestionario.id,
      label: `${cuestionario.nombre} · versión ${cuestionario.version} · ${cuestionario.estado}`,
    })),
  );

  readonly cantidadImparticiones = computed(
    () =>
      this.imparticiones().filter(
        (imparticion) => imparticion.activo && imparticion.grupoId === this.grupoSeleccionado(),
      ).length,
  );

  ngOnInit(): void {
    forkJoin({
      grupos: this.catalogosApi.grupos({ pageSize: 500 }),
      imparticiones: this.catalogosApi.imparticiones({ pageSize: 500 }),
      cuestionarios: this.cuestionariosApi.listarCuestionarios({ pageSize: 500 }),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (catalogos) => {
          this.grupos.set(catalogos.grupos.items);
          this.imparticiones.set(catalogos.imparticiones.items);
          this.cuestionarios.set(catalogos.cuestionarios.items);
          this.cargando.set(false);
        },
        error: (error: unknown) => {
          this.error.set(mensajeApi(error, 'No se pudieron cargar los catálogos.'));
          this.cargando.set(false);
        },
      });

    this.form.controls.grupoId.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((grupoId) => this.grupoSeleccionado.set(grupoId));
  }

  horaTexto(): string {
    return formatearHora(this.ahoraMs());
  }

  enviar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.notificacion.warning('Revisa los campos marcados antes de continuar.');
      return;
    }
    const valores = this.form.getRawValue();
    if (valores.grupoId === null || valores.cuestionarioId === null) {
      this.notificacion.warning('Selecciona el grupo y el cuestionario.');
      return;
    }
    const input: SesionLoteInput = {
      grupoId: valores.grupoId,
      cuestionarioId: valores.cuestionarioId,
      inicio: fechaHora(valores.inicioFecha, valores.inicioHora),
      fin: fechaHora(valores.finFecha, valores.finHora),
    };
    this.guardando.set(true);
    this.error.set('');
    this.api
      .crearSesionesLote(input)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (sesiones) => {
          this.guardando.set(false);
          this.notificacion.success(`Se crearon ${sesiones.length} sesiones para el grupo.`);
          void this.router.navigate(['/app/sesiones']);
        },
        error: (error: unknown) => {
          this.guardando.set(false);
          this.error.set(mensajeApi(error, 'No se pudieron crear las sesiones en lote.'));
          this.notificacion.error(this.error());
        },
      });
  }
}
