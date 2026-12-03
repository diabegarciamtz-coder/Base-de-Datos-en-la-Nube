import { Component, HostListener, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { EvaluacionService } from '../../core/data/evaluacion.service';
import type { BorradorLocal } from '../../core/data/evaluacion.service';
import {
  EstadoParticipacion,
  EntradaSesion,
  FormularioSesion,
} from '../../core/models/domain.models';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';
import { LoaderComponent } from '../../shared/components/loader.component';

type Pantalla = 'entrada' | 'cargando' | 'formulario' | 'enviado';

interface ResumenParticipacion {
  codigo: string;
  grupo: string;
  numAlumnos: number;
  inicio: string;
  fin: string;
}

@Component({
  selector: 'app-evaluacion-page',
  imports: [LoaderComponent, ConfirmDialogComponent],
  template: `
    <main class="encuesta" id="contenido-principal">
      <header class="encuesta__header">
        <div class="encuesta__header-inner">
          <div>
            <p class="encuesta__universidad">Universidad del Norte de Guanajuato</p>
            <h1>Evaluación docente</h1>
          </div>
          <div class="encuesta__header-derecha">
            @if (resumen(); as datos) {
              <span class="encuesta__grupo">Grupo {{ datos.grupo }} · {{ datos.codigo }}</span>
            }
            @if (pantalla() === 'formulario' || pantalla() === 'enviado') {
              <button type="button" class="encuesta__logout" (click)="intentarSalir()">Salir</button>
            }
          </div>
        </div>
      </header>

      <div class="encuesta__contenido">
        @switch (pantalla()) {
          @case ('cargando') {
            <section class="card" aria-busy="true">
              <app-loader label="Recuperando tu evaluación…" />
            </section>
          }

          @case ('entrada') {
            <section class="card entrada" aria-labelledby="entrada-titulo">
              <h2 id="entrada-titulo">Entra con la clave de tu grupo</h2>
              <p>
                No necesitas cuenta ni contraseña. La clave te la proporciona tu profesor o la
                coordinación académica.
              </p>

              <form (submit)="entrar($event)" novalidate>
                <div class="field">
                  <label for="clave-grupo">Clave del grupo</label>
                  <input
                    id="clave-grupo"
                    name="clave"
                    type="text"
                    autocomplete="off"
                    autocapitalize="characters"
                    spellcheck="false"
                    placeholder="Ej. GTI171"
                    maxlength="20"
                    [value]="clave()"
                    (input)="cambiarClave($event)"
                  />
                  <p class="field-hint">Puedes escribirla en mayúsculas o minúsculas.</p>
                </div>

                @if (error()) {
                  <p class="notice notice--danger" role="alert">{{ error() }}</p>
                }

                <button class="btn btn--block" type="submit" [disabled]="cargandoEntrada()">
                  {{ cargandoEntrada() ? 'Validando grupo…' : 'Comenzar evaluación' }}
                </button>
                <button class="btn btn--ghost" type="button" (click)="regresar()">Regresar</button>
              </form>

              <p class="aviso">
                <strong>Tu evaluación es anónima.</strong> No se guarda tu nombre ni tu matrícula.
                Solo se registra un código de participación para evitar envíos duplicados.
              </p>
            </section>
          }

          @case ('formulario') {
            <p class="notice notice--info aviso">
              Califica del <strong>1 al 10</strong> cada pregunta para <strong>todos</strong> tus
              profesores. Los comentarios son opcionales. Tu avance se guarda en este dispositivo.
            </p>

            @if (cerrada()) {
              <p class="notice notice--warning" role="alert">
                La ventana de evaluación ya cerró. Tus respuestas no se enviaron; conserva este
                avance e informa a la coordinación.
              </p>
            }

            <section class="card">
              <h2>Preguntas</h2>
              <ol class="preguntas" aria-label="Preguntas de la evaluación">
                @for (pregunta of preguntas(); track pregunta.id_pregunta) {
                  <li class="pregunta">
                    <span class="pregunta__codigo">P{{ pregunta.numero }}</span>
                    <span>{{ pregunta.texto }}</span>
                  </li>
                }
              </ol>
            </section>

            <section>
              <h2>Calificaciones por profesor</h2>
              <div class="tabla-contenedor">
                <table class="data-table calificaciones" [style.min-width.px]="250 + preguntas().length * 62">
                  <thead>
                    <tr>
                      <th scope="col" class="profesor-celda profesor-celda--cabecera">Profesor y materia</th>
                      @for (pregunta of preguntas(); track pregunta.id_pregunta) {
                        <th scope="col" class="celda-cabecera">P{{ pregunta.numero }}</th>
                      }
                    </tr>
                  </thead>
                  <tbody>
                    @for (profesor of profesores(); track profesor.id_imparticion) {
                      <tr>
                        <th scope="row" class="profesor-celda">
                          <span class="profesor-nombre">{{ profesor.profesor }}</span>
                          <span class="profesor-materia">{{ profesor.materia }}</span>
                        </th>
                        @for (pregunta of preguntas(); track pregunta.id_pregunta) {
                                                    <td class="celda">
                            <select
                              class="celda__input"
                              [attr.data-imparticion]="profesor.id_imparticion"
                              [attr.data-pregunta]="pregunta.id_pregunta"
                              [attr.aria-label]="'Profesor ' + profesor.profesor + ', pregunta ' + pregunta.numero + ', de 0 a 10'"
                              [value]="valor(profesor.id_imparticion, pregunta.id_pregunta) ?? ''"
                              [disabled]="cerrada() || enviando()"
                              (change)="cambiarCalificacion($event, profesor.id_imparticion, pregunta.id_pregunta)"
                            >
                              <option value="">Selecciona</option>
                              @for (i of [10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0]; track i) {
                                <option [value]="i">{{ i }}</option>
                              }
                            </select>
                          </td>
                        }
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            </section>

            <section class="card">
              <h2>Comentarios por profesor</h2>
              <div class="comentarios">
                @for (profesor of profesores(); track profesor.id_imparticion) {
                  <div class="comentario">
                    <label class="comentario__etiqueta" [attr.for]="'comentario-' + profesor.id_imparticion">
                      {{ profesor.profesor }} <span>· {{ profesor.materia }}</span>
                    </label>
                    <textarea
                      [id]="'comentario-' + profesor.id_imparticion"
                      rows="3"
                      maxlength="500"
                      placeholder="Comentario opcional (máximo 500 caracteres)"
                      [value]="comentario(profesor.id_imparticion)"
                      [disabled]="cerrada() || enviando()"
                      (input)="cambiarComentario(profesor.id_imparticion, $event)"
                    ></textarea>
                    <p class="comentario__contador">
                      {{ comentario(profesor.id_imparticion).length }}/500 caracteres
                    </p>
                  </div>
                }
              </div>
            </section>

            @if (error()) {
              <p class="notice notice--danger" role="alert">{{ error() }}</p>
            }

            <section class="acciones">
              <div class="acciones__estado" role="status" aria-live="polite">
                <span class="badge" [class.badge--success]="faltantes() === 0" [class.badge--warning]="faltantes() > 0">
                  {{ faltantes() === 0 ? 'Calificaciones completas' : 'Faltan ' + faltantes() }}
                </span>
                <span>{{ completas() }} de {{ total() }} calificaciones</span>
                @if (guardado()) {
                  <span class="acciones__dispositivo">{{ guardado() }}</span>
                }
              </div>
              <div class="acciones__botones">
                <button type="button" class="btn btn--ghost" (click)="irAPrimeraFaltante()">
                  Revisar lo que falta
                </button>
                <button
                  type="button"
                  class="btn btn--primary"
                  [attr.aria-disabled]="!puedeEnviar()"
                  (click)="abrirConfirmacion()"
                >
                  {{ enviando() ? 'Enviando…' : 'Enviar evaluación' }}
                </button>
              </div>
            </section>
          }

          @case ('enviado') {
            <section class="card exito" aria-labelledby="exito-titulo">
              <h2 id="exito-titulo">¡Evaluación enviada!</h2>
              <p>
                Tus respuestas se registraron de forma anónima con el código
                <strong>{{ resumen()?.codigo }}</strong>.
              </p>
              <p class="notice notice--info">
                No es posible modificarlas. Ya puedes cerrar esta ventana; no se muestra ningún
                resultado al alumno.
              </p>
              <button type="button" class="btn" (click)="salir()">Finalizar</button>
            </section>
          }
        }
      </div>
    </main>

    <app-confirm-dialog
      [visible]="mostrarConfirmacion()"
      title="Enviar evaluación"
      [message]="'Se enviarán ' + total() + ' calificaciones y quedarán bloqueadas. ¿Deseas continuar?'"
      confirmLabel="Sí, enviar"
      id="enviar"
      (confirmed)="enviar()"
      (cancelled)="mostrarConfirmacion.set(false)"
    />

    @if (mostrarSalir()) {
      <div class="dialog-backdrop">
        <section class="dialog" role="dialog" aria-modal="true" aria-labelledby="dialog-salir-titulo">
          <h2 id="dialog-salir-titulo">¿Guardar tu avance?</h2>
          <p>
            Puedes guardar las calificaciones y comentarios que llevas para continuar después en
            este dispositivo. Si sales sin guardar, se perderá el avance de esta sesión.
          </p>
          <div class="dialog__actions">
            <button type="button" class="btn btn--ghost" (click)="cancelarSalir()">Seguir aquí</button>
            <button type="button" class="btn btn--ghost" (click)="confirmarSalirSinGuardar()">
              Salir sin guardar
            </button>
            <button type="button" class="btn btn--primary" (click)="confirmarGuardarYSalir()">
              Guardar y salir
            </button>
          </div>
        </section>
      </div>
    }

    @if (mostrarRestaurar()) {
      <div class="dialog-backdrop">
        <section class="dialog" role="dialog" aria-modal="true" aria-labelledby="dialog-restaurar-titulo">
          <h2 id="dialog-restaurar-titulo">¿Recuperar tu avance?</h2>
          <p>
            Encontramos respuestas guardadas en este dispositivo. ¿Quieres continuar donde te
            quedaste o empezar desde cero?
          </p>
          <div class="dialog__actions">
            <button type="button" class="btn btn--ghost" (click)="descartarProgreso()">
              Empezar de 0
            </button>
            <button type="button" class="btn btn--primary" (click)="restaurarProgreso()">
              Recuperar avance
            </button>
          </div>
        </section>
      </div>
    }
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
      .entrada { max-width: 560px; margin: 24px auto 0; display: grid; gap: 16px; }
      .entrada p { margin: 0; color: var(--text-muted); }
      .entrada form { display: grid; gap: 16px; }
      .entrada .btn { min-height: 52px; font-size: 16px; font-weight: 700; }
      h2 { font-size: 18px; margin: 0 0 16px; }
      .preguntas { margin: 0; padding-left: 0; list-style: none; display: grid; grid-template-columns: repeat(auto-fit, minmax(340px, 1fr)); gap: 10px 32px; }
      .pregunta { display: flex; gap: 10px; font-size: 14px; }
      .pregunta__codigo { flex: 0 0 32px; color: #1f3a5f; font-weight: 700; }
      .tabla-contenedor { overflow-x: auto; background: #fff; border: 1px solid var(--border); border-radius: 12px; }
      .calificaciones th, .calificaciones td { padding: 12px 14px; }
      .celda-cabecera { text-align: center !important; }
      .profesor-celda { position: sticky; left: 0; z-index: 1; min-width: 250px; background: #fff; text-align: left; }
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
      .btn--primary { min-height: 48px; padding: 0 24px; border-radius: 8px; font-size: 16px; font-weight: 700; background: #1f3a5f; border-color: #1f3a5f; }
      .btn--primary[aria-disabled='true'] { background: #c5cbd3; border-color: #c5cbd3; color: #1b2430; cursor: not-allowed; }
      .exito { display: grid; gap: 12px; justify-items: start; max-width: 640px; margin: 24px auto 0; }
      .dialog-backdrop { position: fixed; inset: 0; z-index: 1500; display: grid; place-items: center; padding: 1rem; background: rgb(15 23 42 / 55%); }
      .dialog { width: min(30rem, 100%); background: var(--surface); border-radius: 1rem; padding: 1.5rem; box-shadow: var(--shadow-lg); }
      .dialog h2 { margin-top: 0; font-size: 1.15rem; }
      .dialog p { color: var(--text-muted); line-height: 1.5; }
      .dialog__actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 0.75rem; margin-top: 1.5rem; }
      @media (max-width: 640px) {
        .encuesta__header { padding: 20px 16px; }
        .encuesta__header-inner, .encuesta__header-derecha { align-items: flex-start; flex-direction: column; gap: 10px; }
        .encuesta__contenido { padding: 20px 16px 40px; gap: 20px; }
        .preguntas { grid-template-columns: minmax(0, 1fr); }
        .acciones, .acciones__botones { width: 100%; flex-direction: column; align-items: stretch; }
      }
    `,
  ],
})
export class EvaluacionPageComponent implements OnInit, OnDestroy {
  private readonly servicio = inject(EvaluacionService);
  private readonly router = inject(Router);

  readonly pantalla = signal<Pantalla>('entrada');
  readonly clave = signal('');
  readonly error = signal('');
  readonly resumen = signal<ResumenParticipacion | null>(null);
  readonly formulario = signal<FormularioSesion | null>(null);
  readonly respuestas = signal<Record<string, number>>({});
  readonly comentarios = signal<Record<string, string>>({});
  readonly enviando = signal(false);
  readonly cerrada = signal(false);
  readonly cargandoEntrada = signal(false);
  readonly mostrarConfirmacion = signal(false);
  readonly guardado = signal('');
  readonly mostrarSalir = signal(false);
  readonly mostrarRestaurar = signal(false);
  private resolverSalir: ((v: boolean) => void) | null = null;
  private cambiosSinEnviar = false;

  readonly preguntas = computed(() => this.formulario()?.preguntas ?? []);
  readonly profesores = computed(() => this.formulario()?.sesiones ?? []);
  readonly total = computed(() => this.preguntas().length * this.profesores().length);
  readonly completas = computed(
    () => Object.values(this.respuestas()).filter((valor) => valor >= 0 && valor <= 10).length,
  );
  readonly faltantes = computed(() => Math.max(0, this.total() - this.completas()));
  readonly puedeEnviar = computed(
    () =>
      this.pantalla() === 'formulario' &&
      !this.cerrada() &&
      !this.enviando() &&
      this.total() > 0 &&
      this.faltantes() === 0,
  );

  private token = '';
  private intervalo: ReturnType<typeof setInterval> | null = null;
  private readonly alCambiarVisibilidad = (): void => {
    if (document.visibilityState === 'visible') {
      void this.verificarEstado();
    }
  };

  ngOnInit(): void {
    const token = this.servicio.leerToken();
    if (token) {
      this.token = token;
      void this.restaurar(token);
    }
    this.intervalo = setInterval(() => void this.verificarEstado(), 20000);
    document.addEventListener('visibilitychange', this.alCambiarVisibilidad);
  }

  @HostListener('window:beforeunload', ['$event'])
  antesDeSalir(event: BeforeUnloadEvent): void {
    if (this.cambiosSinEnviar && this.pantalla() === 'formulario') {
      event.preventDefault();
      event.returnValue = '';
    }
  }

  ngOnDestroy(): void {
    if (this.intervalo) {
      clearInterval(this.intervalo);
    }
    document.removeEventListener('visibilitychange', this.alCambiarVisibilidad);
  }

  cambiarClave(event: Event): void {
    this.clave.set((event.target as HTMLInputElement).value.toUpperCase());
  }

  async entrar(event: Event): Promise<void> {
    event.preventDefault();
    const clave = this.clave().trim().toUpperCase();
    if (!/^[A-Z0-9][A-Z0-9_-]{1,19}$/.test(clave)) {
      this.error.set('La clave del grupo debe tener entre 2 y 20 caracteres (letras, números, guion o guion bajo).');
      return;
    }
    this.error.set('');
    this.cargandoEntrada.set(true);
    this.pantalla.set('cargando');
    try {
      const entrada = await this.servicio.entrar(clave);
      if (!entrada.ok || !entrada.token) {
        this.error.set(entrada.mensaje ?? 'No fue posible entrar a la evaluación.');
        this.pantalla.set('entrada');
        return;
      }
      this.aplicar(entrada, entrada.token);
    } catch (error) {
      this.error.set(mensaje(error, 'No fue posible conectar con el servidor.'));
      this.pantalla.set('entrada');
    } finally {
      this.cargandoEntrada.set(false);
    }
  }

  valor(idImparticion: number, idPregunta: number): number | null {
    const valor = this.respuestas()[this.claveCelda(idImparticion, idPregunta)];
    return typeof valor === 'number' ? valor : null;
  }

  comentario(idImparticion: number): string {
    return this.comentarios()[idImparticion] ?? '';
  }

  cambiarCalificacion(event: Event, idImparticion: number, idPregunta: number): void {
    const input = event.target as HTMLSelectElement | HTMLInputElement;
    const texto = input.value.trim();
    const celda = this.claveCelda(idImparticion, idPregunta);
    if (texto === '') {
      this.respuestas.update((actuales) => {
        const copia = { ...actuales };
        delete copia[celda];
        return copia;
      });
    } else {
      const numero = Number(texto);
      if (!Number.isInteger(numero) || numero < 0 || numero > 10) {
        input.value = this.valor(idImparticion, idPregunta)?.toString() ?? '';
        return;
      }
      this.respuestas.update((actuales) => ({ ...actuales, [celda]: numero }));
    }
    this.cambiosSinEnviar = true;
    this.guardarBorrador();
  }

  cambiarComentario(idImparticion: number, event: Event): void {
    const texto = (event.target as HTMLTextAreaElement).value.slice(0, 500);
    this.comentarios.update((actuales) => ({ ...actuales, [idImparticion]: texto }));
    this.cambiosSinEnviar = true;
    this.guardarBorrador();
  }

  irAPrimeraFaltante(): void {
    const primero = this.profesores()
      .flatMap((profesor) =>
        this.preguntas().map((pregunta) => ({ profesor, pregunta })),
      )
      .find(({ profesor, pregunta }) => this.valor(profesor.id_imparticion, pregunta.id_pregunta) === null);

    if (!primero) {
      return;
    }
    const selector =
      `input[data-imparticion="${primero.profesor.id_imparticion}"]` +
      `[data-pregunta="${primero.pregunta.id_pregunta}"]`;
    document.querySelector<HTMLElement>(selector)?.focus();
  }

  abrirConfirmacion(): void {
    if (!this.puedeEnviar()) {
      this.irAPrimeraFaltante();
      return;
    }
    this.mostrarConfirmacion.set(true);
  }

  async enviar(): Promise<void> {
    this.mostrarConfirmacion.set(false);
    if (!this.puedeEnviar() || !this.token) {
      return;
    }
    this.enviando.set(true);
    this.error.set('');
    try {
      const resultado = await this.servicio.enviar(
        this.token,
        this.respuestasParaEnvio(),
        this.comentariosParaEnvio(),
      );
      if (!resultado.ok) {
        this.cerrada.set(resultado.codigo === 'SESION_CERRADA');
        this.error.set(resultado.mensaje ?? 'No fue posible enviar la evaluación.');
        return;
      }
      this.servicio.limpiarBorrador(this.token);
      this.cambiosSinEnviar = false;
      this.pantalla.set('enviado');
    } catch (error) {
      this.error.set(mensaje(error, 'No fue posible enviar. Revisa tu conexión e inténtalo de nuevo.'));
    } finally {
      this.enviando.set(false);
    }
  }

  async intentarSalir(): Promise<void> {
    if (await this.puedeSalir()) {
      this.salir();
    }
  }

  puedeSalir(): Promise<boolean> | boolean {
    if (!this.cambiosSinEnviar || this.pantalla() !== 'formulario') return true;
    this.mostrarSalir.set(true);
    return new Promise<boolean>((resolve) => { this.resolverSalir = resolve; });
  }

  confirmarGuardarYSalir(): void {
    this.guardarBorrador();
    this.cambiosSinEnviar = false;
    this.mostrarSalir.set(false);
    this.resolverSalir?.(true);
    this.resolverSalir = null;
  }

  confirmarSalirSinGuardar(): void {
    if (this.token) this.servicio.limpiarBorrador(this.token);
    this.cambiosSinEnviar = false;
    this.mostrarSalir.set(false);
    this.resolverSalir?.(true);
    this.resolverSalir = null;
  }

  cancelarSalir(): void {
    this.mostrarSalir.set(false);
    this.resolverSalir?.(false);
    this.resolverSalir = null;
  }

  restaurarProgreso(): void {
    const borrador = this.token ? this.servicio.leerBorrador(this.token) : null;
    if (borrador) {
      this.respuestas.set(this.limpiarRespuestas(borrador.respuestas, this.formulario() ?? undefined));
      this.comentarios.set(borrador.comentarios);
      this.guardado.set('Avance restaurado de este dispositivo.');
      this.cambiosSinEnviar = true;
    }
    this.mostrarRestaurar.set(false);
  }

  descartarProgreso(): void {
    if (this.token) this.servicio.limpiarBorrador(this.token);
    this.respuestas.set({});
    this.comentarios.set({});
    this.cambiosSinEnviar = false;
    this.mostrarRestaurar.set(false);
  }

  salir(): void {
    this.servicio.limpiarToken();
    this.token = '';
    this.resumen.set(null);
    this.formulario.set(null);
    this.respuestas.set({});
    this.comentarios.set({});
    this.cerrada.set(false);
    this.error.set('');
    this.guardado.set('');
    this.cambiosSinEnviar = false;
    this.mostrarSalir.set(false);
    this.mostrarRestaurar.set(false);
    this.mostrarConfirmacion.set(false);
    this.pantalla.set('entrada');
  }

  regresar(): void {
    void this.router.navigate(['/login']);
  }

  // -------------------------------------------------------------------
  // Internos
  // -------------------------------------------------------------------
  private aplicar(datos: EntradaSesion | EstadoParticipacion, token: string): void {
    this.token = token;
    this.servicio.guardarToken(token);
    this.resumen.set({
      codigo: datos.participacion ?? '',
      grupo: datos.grupo ?? '',
      numAlumnos: datos.num_alumnos ?? 0,
      inicio: datos.sesion?.inicio ?? '',
      fin: datos.sesion?.fin ?? '',
    });
    this.formulario.set(datos.formulario ?? { sesiones: [], preguntas: [] });

    if ('enviada' in datos && datos.enviada) {
      this.servicio.limpiarBorrador(token);
      this.pantalla.set('enviado');
      return;
    }

    const borrador = this.servicio.leerBorrador(token);
    if (borrador && this.borradorTieneContenido(borrador)) {
      this.mostrarRestaurar.set(true);
    }

    if ('sesion_abierta' in datos && datos.sesion_abierta === false) {
      this.cerrada.set(true);
    }
    this.pantalla.set('formulario');
  }

  private async restaurar(token: string): Promise<void> {
    this.pantalla.set('cargando');
    try {
      const estado = await this.servicio.participacion(token);
      if (!estado.ok) {
        this.servicio.limpiarToken();
        this.token = '';
        this.error.set(estado.mensaje ?? 'La participación ya no es válida.');
        this.pantalla.set('entrada');
        return;
      }
      this.aplicar(estado, token);
    } catch (error) {
      this.error.set(mensaje(error, 'No fue posible recuperar tu evaluación.'));
      this.pantalla.set('entrada');
    }
  }

  private async verificarEstado(): Promise<void> {
    if (!this.token || this.pantalla() === 'enviado' || this.pantalla() === 'entrada') {
      return;
    }
    try {
      const estado = await this.servicio.participacion(this.token);
      if (!estado.ok) {
        return;
      }
      if (estado.enviada) {
        this.pantalla.set('enviado');
        return;
      }
      if (estado.sesion_abierta === false && !this.cerrada()) {
        this.cerrada.set(true);
        this.guardarBorrador();
      }
    } catch {
      // Sin conexión: el borrador local sigue disponible.
    }
  }

  private guardarBorrador(): void {
    if (!this.token || this.pantalla() !== 'formulario') {
      return;
    }
    this.servicio.guardarBorrador(this.token, this.respuestas(), this.comentarios());
    this.guardado.set('Avance guardado automáticamente en este dispositivo.');
  }

  private respuestasParaEnvio(): { id_imparticion: number; id_pregunta: number; puntuacion: number }[] {
    return Object.entries(this.respuestas()).map(([celda, puntuacion]) => {
      const [idImparticion, idPregunta] = celda.split(':').map(Number);
      return { id_imparticion: idImparticion, id_pregunta: idPregunta, puntuacion };
    });
  }

  private comentariosParaEnvio(): { id_imparticion: number; texto: string }[] {
    return Object.entries(this.comentarios())
      .filter(([, texto]) => texto.trim().length > 0)
      .map(([idImparticion, texto]) => ({
        id_imparticion: Number(idImparticion),
        texto: texto.trim(),
      }));
  }

  private limpiarRespuestas(
    respuestas: Record<string, number>,
    formulario: FormularioSesion | undefined,
  ): Record<string, number> {
    if (!formulario) {
      return {};
    }
    const validas = new Set<string>();
    for (const profesor of formulario.sesiones) {
      for (const pregunta of formulario.preguntas) {
        validas.add(this.claveCelda(profesor.id_imparticion, pregunta.id_pregunta));
      }
    }
    return Object.fromEntries(
      Object.entries(respuestas).filter(
        ([celda, valor]) => validas.has(celda) && Number.isInteger(valor) && valor >= 0 && valor <= 10,
      ),
    );
  }

  private claveCelda(idImparticion: number, idPregunta: number): string {
    return `${idImparticion}:${idPregunta}`;
  }

  private borradorTieneContenido(borrador: BorradorLocal): boolean {
    return (
      Object.keys(borrador.respuestas ?? {}).length > 0 ||
      Object.values(borrador.comentarios ?? {}).some((texto) => texto.trim().length > 0)
    );
  }
}

function mensaje(error: unknown, porDefecto: string): string {
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }
  return porDefecto;
}

