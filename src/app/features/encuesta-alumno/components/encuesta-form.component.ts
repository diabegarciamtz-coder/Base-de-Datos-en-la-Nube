import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, ElementRef, OnInit, computed, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatDialog } from '@angular/material/dialog';
import { Router } from '@angular/router';
import {
  Observable,
  Subject,
  debounceTime,
  filter,
  fromEvent,
  map,
  merge,
  of,
  switchMap,
  timer,
  catchError,
} from 'rxjs';
import { AuthService } from '../../../core/auth/auth.service';
import {
  CalificacionEncuesta,
  ComentarioEncuesta,
  FormularioEncuesta,
  Pregunta,
} from '../../../core/models/domain.models';
import { CuestionarioPreviewComponent } from '../../cuestionarios/cuestionario-preview.component';
import { DatosEnvio, EncuestaService } from '../encuesta.service';
import { ConfirmacionEnvioDialogComponent } from './encuesta-confirmacion.component';

type Calificaciones = Record<string, number>;
type Comentarios = Record<number, string>;

@Component({
  selector: 'app-encuesta-form',
  imports: [CuestionarioPreviewComponent],
  template: `
    <main #raiz class="encuesta" id="contenido-principal">
      <header class="encuesta__header">
        <div class="encuesta__header-inner">
          <div>
            <p class="encuesta__universidad">Universidad del Norte de Guanajuato</p>
            <h1>Evaluación docente</h1>
          </div>
          <div class="encuesta__header-derecha">
            <span class="encuesta__grupo">{{ grupoTexto() }}</span>
            <button type="button" class="encuesta__logout" (click)="cerrarSesion()">
              Cerrar sesión
            </button>
          </div>
        </div>
      </header>

      <div class="encuesta__contenido">
        @if (cargando()) {
          <section class="card" aria-busy="true"><p>Cargando evaluación…</p></section>
        } @else if (errorCarga()) {
          <section class="card">
            <p class="notice notice--danger" role="alert">{{ errorCarga() }}</p>
            <button type="button" class="btn" (click)="cargar()">Reintentar</button>
          </section>
        } @else if (enviado()) {
          <section class="card exito">
            <h2>¡Encuesta enviada!</h2>
            <p>Tus respuestas se registraron de forma anónima y ya no puedes modificarlas.</p>
            <p class="notice notice--info">
              Tus respuestas se conservan sin vínculo con tu identidad. El alumno no ve promedios,
              comentarios de otros profesores ni resultados individuales.
            </p>
            <button type="button" class="btn" (click)="cerrarSesion()">Cerrar sesión</button>
          </section>
        } @else {
          <p class="notice notice--info aviso">
            Tus respuestas son <strong>anónimas</strong>: no se vinculan a tu identidad. Califica cada
            pregunta del 1 al 10 para todos tus profesores.
          </p>

          @if (sesionCerrada()) {
            <p class="notice notice--warning" role="alert">
              La sesión se cerró durante la evaluación. Tus respuestas se conservan en este
              dispositivo; inicia sesión de nuevo para continuar.
            </p>
          }

          <section class="card">
            <h2>Preguntas</h2>
            <app-cuestionario-preview [preguntas]="preguntas()" />
          </section>

          <section>
            <h2>Calificaciones por profesor</h2>
            <div class="tabla-contenedor">
              <table
                class="data-table calificaciones"
                [style.min-width.px]="230 + preguntas().length * 62"
              >
                <thead>
                  <tr>
                    <th scope="col" class="profesor-celda profesor-celda--cabecera">
                      Profesor y materia
                    </th>
                    @for (pregunta of preguntas(); track pregunta.id) {
                      <th scope="col" class="celda-cabecera">{{ codigo(pregunta) }}</th>
                    }
                  </tr>
                </thead>
                <tbody>
                  @for (sesion of sesiones(); track sesion.sesionId; let indiceProfesor = $index) {
                    <tr>
                      <th scope="row" class="profesor-celda">
                        <span class="profesor-nombre">{{ sesion.profesorNombre }}</span>
                        <span class="profesor-materia">{{ sesion.materiaNombre }}</span>
                      </th>
                      @for (pregunta of preguntas(); track pregunta.id; let indicePregunta = $index) {
                        <td class="celda">
                          <input
                            class="celda__input"
                            type="number"
                            min="1"
                            max="10"
                            step="1"
                            placeholder="–"
                            inputmode="numeric"
                            [attr.data-sesion]="sesion.sesionId"
                            [attr.data-pregunta]="pregunta.id"
                            [attr.aria-label]="
                              'Profesor ' +
                              (indiceProfesor + 1) +
                              ', pregunta ' +
                              (indicePregunta + 1) +
                              ', puntuación de 1 a 10'
                            "
                            [value]="valor(sesion.sesionId, pregunta.id) ?? ''"
                            [disabled]="sesionCerrada() || enviando()"
                            (input)="cambiarCalificacion($event, sesion.sesionId, pregunta.id)"
                          />
                        </td>
                      }
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </section>

          <section class="card">
            <h2>Comentarios por profesor y materia</h2>
            <div class="comentarios">
              @for (sesion of sesiones(); track sesion.sesionId) {
                <div class="comentario">
                  <label class="comentario__etiqueta" [attr.for]="'comentario-' + sesion.sesionId">
                    {{ sesion.profesorNombre }} <span>· {{ sesion.materiaNombre }}</span>
                  </label>
                  <textarea
                    [id]="'comentario-' + sesion.sesionId"
                    rows="3"
                    maxlength="500"
                    placeholder="Comentario opcional (máx. 500 caracteres)"
                    [value]="comentario(sesion.sesionId)"
                    [disabled]="sesionCerrada() || enviando()"
                    (input)="cambiarComentario(sesion.sesionId, $event)"
                  ></textarea>
                  <p class="comentario__contador">
                    {{ comentario(sesion.sesionId).length }}/500 caracteres
                  </p>
                </div>
              }
            </div>
          </section>

          @if (errorEnvio()) {
            <p class="notice notice--danger" role="alert">{{ errorEnvio() }}</p>
          }

          <section class="acciones">
            <div class="acciones__estado" role="status" aria-live="polite">
              <span
                class="badge"
                [class.badge--success]="!sucio()"
                [class.badge--warning]="sucio()"
              >
                {{ sucio() ? 'Cambios sin guardar' : 'Cambios guardados' }}
              </span>
              <span>{{ completas() }} de {{ total() }} calificaciones completas</span>
              <span class="acciones__dispositivo">El borrador queda en este dispositivo y se borra al enviar.</span>
            </div>
            <div class="acciones__botones">
              @if (!puedeEnviar()) {
                <p class="acciones__ayuda" id="ayuda-envio" aria-live="polite">{{ textoFaltante() }}</p>
                <button type="button" class="acciones__revisar" (click)="irAPrimeraFaltante()">
                  Revisar lo que falta
                </button>
              }
              <button
                type="button"
                class="btn btn--ghost acciones__guardar"
                [disabled]="sucio() === false || sesionCerrada() || enviando()"
                (click)="guardarCambios()"
              >
                Guardar cambios
              </button>
              <button
                type="button"
                class="btn btn--primary"
                [attr.aria-disabled]="!puedeEnviar()"
                [attr.aria-describedby]="puedeEnviar() ? null : 'ayuda-envio'"
                (click)="abrirConfirmacion()"
              >
                Enviar encuesta
              </button>
            </div>
          </section>
        }
      </div>
    </main>
  `,
  styles: [
    `
      .encuesta { min-height: 100vh; background: var(--bg); }
      .encuesta__header { background: #1f3a5f; color: #fff; padding: 24px 48px; }
      .encuesta__header-inner { display: flex; align-items: center; justify-content: space-between; gap: 20px; }
      .encuesta__universidad { margin: 0 0 6px; font-size: 14px; }
      .encuesta__header h1 { margin: 0; color: #fff; font-size: 28px; font-weight: 700; }
      .encuesta__header-derecha { display: flex; align-items: center; gap: 20px; }
      .encuesta__grupo { font-size: 15px; font-weight: 600; white-space: nowrap; }
      .encuesta__logout { min-height: 44px; padding: 0 14px; border: 1px solid #fff; border-radius: 8px; background: transparent; color: #fff; font-size: 14px; font-weight: 600; cursor: pointer; }
      .encuesta__logout:hover { background: rgb(255 255 255 / 14%); }
      .encuesta__contenido { width: 100%; max-width: 1280px; margin: 0 auto; padding: 28px 24px 56px; display: grid; gap: 28px; }
      .aviso { margin: 0; background: #e3ecf7; border-radius: 8px; padding: 14px 18px; font-size: 15px; }
      h2 { font-size: 18px; margin: 0 0 16px; }
      .preguntas { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(340px, 1fr)); gap: 10px 32px; }
      .pregunta { display: flex; gap: 10px; font-size: 14px; }
      .pregunta__codigo { flex: 0 0 28px; width: 28px; color: #1f3a5f; font-weight: 700; }
      .tabla-contenedor { overflow-x: auto; background: #fff; border: 1px solid var(--border); border-radius: 12px; }
      .calificaciones th, .calificaciones td { padding: 12px 14px; }
      .celda-cabecera { text-align: center !important; }
      .profesor-celda { position: sticky; left: 0; z-index: 1; min-width: 230px; background: #fff; }
      .profesor-celda--cabecera { z-index: 2; background: #1f3a5f; }
      .profesor-nombre { display: block; font-size: 15px; font-weight: 700; }
      .profesor-materia { display: block; font-size: 14px; color: #4a5568; font-weight: 400; }
      .celda { text-align: center; }
      .celda__input { width: 52px; height: 44px; min-height: 44px; padding: 0; text-align: center; font-size: 15px; border: 1px solid #8a94a3; border-radius: 6px; appearance: textfield; }
      .celda__input::-webkit-inner-spin-button { appearance: none; }
      .comentarios { display: grid; gap: 20px; }
      .comentario { display: grid; gap: 6px; }
      .comentario__etiqueta { font-size: 15px; font-weight: 700; }
      .comentario__etiqueta span { color: #4a5568; font-weight: 400; }
      .comentario textarea { width: 100%; border: 1px solid #8a94a3; border-radius: 8px; }
      .comentario__contador { margin: 0; font-size: 13px; color: var(--text-muted); text-align: right; }
      .acciones { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 16px; }
      .acciones__estado { display: grid; gap: 6px; justify-items: start; font-size: 14px; color: var(--text-muted); }
      .acciones__dispositivo { font-size: 13px; }
      .acciones__botones { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 12px; }
      .acciones__ayuda { flex: 1 1 100%; margin: 0; font-size: 13px; color: var(--warning); text-align: right; }
      .acciones__revisar { border: 0; background: none; padding: 0; color: var(--primary); font-size: 13px; font-weight: 700; cursor: pointer; text-decoration: underline; }
      .btn--primary { min-height: 48px; padding: 0 24px; border-radius: 8px; font-size: 16px; font-weight: 700; background: #1f3a5f; border-color: #1f3a5f; }
      .btn--primary:disabled, .btn--primary[aria-disabled='true'] { background: #c5cbd3; border-color: #c5cbd3; color: #1b2430; cursor: not-allowed; }
      .exito { display: grid; gap: 12px; justify-items: start; }
      @media (max-width: 640px) {
        .encuesta__header { padding: 20px 16px; }
        .encuesta__header-inner, .encuesta__header-derecha { align-items: flex-start; flex-direction: column; gap: 10px; }
        .encuesta__contenido { padding: 20px 16px 40px; gap: 20px; }
        .preguntas { grid-template-columns: minmax(0, 1fr); }
        .acciones, .acciones__botones { width: 100%; flex-direction: column; align-items: stretch; }
        .acciones__ayuda { text-align: left; }
        .acciones__guardar { width: 100%; }
      }
    `,
  ],
})
export class EncuestaFormComponent implements OnInit {
  private readonly servicio = inject(EncuestaService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly destroyRef = inject(DestroyRef);
  private readonly raiz = viewChild.required<ElementRef<HTMLElement>>('raiz');
  private readonly cambios = new Subject<void>();

  readonly cargando = signal(true);
  readonly formulario = signal<FormularioEncuesta | null>(null);
  readonly claveBorrador = signal('');
  readonly calificaciones = signal<Calificaciones>({});
  readonly comentarios = signal<Comentarios>({});
  readonly sucio = signal(false);
  readonly enviando = signal(false);
  readonly enviado = signal(false);
  readonly sesionCerradaPorApi = signal(false);
  readonly errorCarga = signal('');
  readonly errorEnvio = signal('');

  readonly sesionCerrada = computed(
    () => this.sesionCerradaPorApi() || !this.auth.isAuthenticated(),
  );
  readonly preguntas = computed(() => this.formulario()?.preguntas ?? []);
  readonly sesiones = computed(() => this.formulario()?.sesiones ?? []);
  readonly total = computed(() => this.preguntas().length * this.sesiones().length);
  readonly completas = computed(
    () => Object.values(this.calificaciones()).filter((valor) => valor >= 1 && valor <= 10).length,
  );
  readonly grupoTexto = computed(() => {
    const clave = this.formulario()?.grupoClave.trim();
    return clave ? `Grupo ${clave}` : 'Grupo';
  });
  readonly puedeEnviar = computed(
    () =>
      !this.cargando() &&
      !this.sesionCerrada() &&
      !this.enviando() &&
      !this.enviado() &&
      this.total() > 0 &&
      this.completas() === this.total() &&
      !this.sucio(),
  );
  readonly textoFaltante = computed(() => {
    const partes: string[] = [];
    if (this.completas() < this.total()) {
      const detalle: string[] = [];
      for (const sesion of this.sesiones()) {
        const pendientes = this.preguntas()
          .filter((pregunta) => this.valor(sesion.sesionId, pregunta.id) === null)
          .map((pregunta) => this.codigo(pregunta));
        if (pendientes.length > 0) {
          detalle.push(`${sesion.profesorNombre} (${pendientes.join(', ')})`);
        }
      }
      const lista = detalle.slice(0, 3).join('; ');
      const sufijo = detalle.length > 3 ? '…' : '';
      partes.push(
        `Faltan ${this.total() - this.completas()} calificaciones: ${lista}${sufijo}.`,
      );
    }
    if (this.sucio()) {
      partes.push('Guarda los cambios antes de enviar.');
    }
    if (this.sesionCerrada()) {
      partes.push('La sesión está cerrada; tus respuestas se conservan en este dispositivo.');
    }
    if (this.enviando()) {
      partes.push('Enviando respuestas…');
    }
    return partes.join(' ');
  });

  constructor() {
    this.cambios
      .pipe(debounceTime(500), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.guardarBorrador());

    merge(timer(15000, 15000), fromEvent(document, 'visibilitychange'))
      .pipe(
        filter(() => document.visibilityState === 'visible'),
        filter(() => this.formulario() !== null && !this.enviado() && !this.sesionCerrada()),
        switchMap(() =>
          this.servicio
            .verificarSesiones(this.sesiones().map((sesion) => sesion.sesionId))
            .pipe(catchError(() => of<boolean[]>([]))),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((estados) => {
        if (estados.some((abierta) => !abierta)) {
          this.marcarSesionCerrada();
        }
      });
  }

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.cargando.set(true);
    this.errorCarga.set('');
    this.servicio
      .cargarFormulario()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (formulario) => {
          this.formulario.set(formulario);
          this.claveBorrador.set(this.servicio.claveBorrador(formulario));
          this.restaurarBorrador();
          this.cargando.set(false);
          this.verificarAhora();
        },
        error: (error: unknown) => {
          const sinSesion =
            error instanceof HttpErrorResponse && (error.status === 401 || error.status === 403);
          this.cargando.set(false);
          this.errorCarga.set(
            sinSesion
              ? 'Tu sesión terminó. Inicia sesión de nuevo para continuar.'
              : 'No pudimos cargar la evaluación. Revisa tu conexión e inténtalo de nuevo.',
          );
        },
      });
  }

  codigo(pregunta: Pregunta): string {
    return pregunta.codigo?.trim() || `P${pregunta.orden}`;
  }

  valor(sesionId: number, preguntaId: number): number | null {
    const valor = this.calificaciones()[this.claveCelda(sesionId, preguntaId)];
    return typeof valor === 'number' ? valor : null;
  }

  comentario(sesionId: number): string {
    return this.comentarios()[sesionId] ?? '';
  }

  cambiarCalificacion(event: Event, sesionId: number, preguntaId: number): void {
    const input = event.target as HTMLInputElement;
    const texto = input.value.trim();
    const celda = this.claveCelda(sesionId, preguntaId);
    if (texto !== '') {
      const numero = Number(texto);
      if (!Number.isInteger(numero) || numero < 1 || numero > 10) {
        input.value = this.valor(sesionId, preguntaId)?.toString() ?? '';
        this.errorEnvio.set('La puntuación debe ser un número entero entre 1 y 10.');
        return;
      }
      this.calificaciones.update((actuales) => ({ ...actuales, [celda]: numero }));
    } else {
      this.calificaciones.update((actuales) => {
        const copia = { ...actuales };
        delete copia[celda];
        return copia;
      });
    }
    this.errorEnvio.set('');
    this.marcarCambio();
  }

  cambiarComentario(sesionId: number, event: Event): void {
    const texto = (event.target as HTMLTextAreaElement).value.slice(0, 500);
    this.comentarios.update((actuales) => ({ ...actuales, [sesionId]: texto }));
    this.marcarCambio();
  }

  guardarCambios(): void {
    this.guardarBorrador();
  }

  abrirConfirmacion(): void {
    if (!this.puedeEnviar()) {
      this.irAPrimeraFaltante();
      return;
    }
    this.dialog
      .open(ConfirmacionEnvioDialogComponent, {
        width: '440px',
        maxWidth: 'calc(100% - 32px)',
        autoFocus: 'dialog',
        ariaLabelledBy: 'titulo-confirmar-envio',
      })
      .afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((confirmado) => {
        if (confirmado === true) {
          this.enviar();
        }
      });
  }

  irAPrimeraFaltante(): void {
    for (const sesion of this.sesiones()) {
      for (const pregunta of this.preguntas()) {
        if (this.valor(sesion.sesionId, pregunta.id) === null) {
          const selector = `input[data-sesion="${sesion.sesionId}"][data-pregunta="${pregunta.id}"]`;
          this.raiz().nativeElement.querySelector<HTMLInputElement>(selector)?.focus();
          return;
        }
      }
    }
  }

  cerrarSesion(): void {
    if (this.sucio()) {
      this.guardarBorrador();
    }
    this.auth.logout();
    void this.router.navigate(['/login']);
  }

  private claveCelda(sesionId: number, preguntaId: number): string {
    return `${sesionId}:${preguntaId}`;
  }

  private marcarCambio(): void {
    this.sucio.set(true);
    this.cambios.next();
  }

  private datos(): DatosEnvio {
    const calificaciones: CalificacionEncuesta[] = Object.entries(this.calificaciones()).map(
      ([celda, valor]) => {
        const [sesionId, preguntaId] = celda.split(':').map(Number);
        return { sesionId, preguntaId, valor };
      },
    );
    const comentarios: ComentarioEncuesta[] = Object.entries(this.comentarios())
      .filter(([, texto]) => texto.trim().length > 0)
      .map(([sesionId, texto]) => ({ sesionId: Number(sesionId), texto }));
    return { calificaciones, comentarios };
  }

  private guardarBorrador(): void {
    const clave = this.claveBorrador();
    if (!clave || this.enviado()) {
      return;
    }
    const datos = this.datos();
    this.servicio.guardarBorrador(clave, datos.calificaciones, datos.comentarios);
    this.sucio.set(false);
  }

  private restaurarBorrador(): void {
    const formulario = this.formulario();
    const clave = this.claveBorrador();
    if (!formulario || !clave) {
      return;
    }
    const borrador = this.servicio.leerBorrador(clave, formulario);
    if (!borrador) {
      this.calificaciones.set({});
      this.comentarios.set({});
      return;
    }
    const calificaciones: Calificaciones = {};
    for (const item of borrador.calificaciones) {
      calificaciones[this.claveCelda(item.sesionId, item.preguntaId)] = item.valor;
    }
    const comentarios: Comentarios = {};
    for (const item of borrador.comentarios) {
      comentarios[item.sesionId] = item.texto;
    }
    this.calificaciones.set(calificaciones);
    this.comentarios.set(comentarios);
  }

  private verificarAhora(): void {
    const sesionIds = this.sesiones().map((sesion) => sesion.sesionId);
    if (sesionIds.length === 0 || this.enviado() || this.sesionCerrada()) {
      return;
    }
    this.servicio
      .verificarSesiones(sesionIds)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (estados) => {
          if (estados.some((abierta) => !abierta)) {
            this.marcarSesionCerrada();
          }
        },
        error: () => undefined,
      });
  }

  private marcarSesionCerrada(): void {
    if (this.sesionCerradaPorApi()) {
      return;
    }
    this.guardarBorrador();
    this.sesionCerradaPorApi.set(true);
  }

  private enviar(): void {
    if (!this.puedeEnviar()) {
      return;
    }
    this.enviando.set(true);
    this.errorEnvio.set('');
    const sesionIds = this.sesiones().map((sesion) => sesion.sesionId);
    this.servicio
      .verificarSesiones(sesionIds)
      .pipe(
        switchMap((estados): Observable<boolean> => {
          if (estados.some((abierta) => !abierta)) {
            this.marcarSesionCerrada();
            return of(false);
          }
          return this.servicio.enviar(this.datos()).pipe(map(() => true));
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (enviado) => {
          this.enviando.set(false);
          if (!enviado) {
            return;
          }
          this.servicio.consumirClave();
          this.servicio.limpiarBorrador(this.claveBorrador());
          this.enviado.set(true);
        },
        error: () => {
          this.enviando.set(false);
          this.errorEnvio.set(
            'No pudimos enviar tus respuestas. Tus cambios se conservan en este dispositivo; vuelve a intentarlo.',
          );
        },
      });
  }
}
