import { Component, computed, EventEmitter, inject, Output, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { TableColumn } from '../../core/models/api.models';
import { CsvAlumno, CsvAlumnoResultado } from '../../core/models/domain.models';
import { NotificationService } from '../../core/services/notification.service';
import { CatalogosService } from './catalogos.service';
import { FilaCatalogo } from './catalogos.models';
import { mensajeError } from './catalogos.util';
import { CatalogosTableComponent } from './components/catalogos-table.component';

const CABECERA = 'clave,nombre,apellidos,contrasenaInicial';

function dividirLinea(linea: string): string[] {
  const celdas: string[] = [];
  let actual = '';
  let entreComillas = false;
  for (let indice = 0; indice < linea.length; indice += 1) {
    const caracter = linea.charAt(indice);
    if (caracter === '"') {
      if (entreComillas && linea.charAt(indice + 1) === '"') {
        actual += '"';
        indice += 1;
      } else {
        entreComillas = !entreComillas;
      }
    } else if (caracter === ',' && !entreComillas) {
      celdas.push(actual.trim());
      actual = '';
    } else {
      actual += caracter;
    }
  }
  celdas.push(actual.trim());
  return celdas;
}

function parsearCsv(texto: string): { filas: CsvAlumno[]; errores: string[] } {
  const lineas = texto
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .filter((linea) => linea.trim().length > 0);
  if (!lineas.length) {
    return { filas: [], errores: ['Captura el contenido del CSV antes de continuar.'] };
  }
  if (dividirLinea(lineas[0] ?? '').join(',') !== CABECERA) {
    return {
      filas: [],
      errores: [`El encabezado debe ser exactamente: ${CABECERA}.`],
    };
  }
  const filas: CsvAlumno[] = [];
  const errores: string[] = [];
  lineas.slice(1).forEach((linea, indice) => {
    const celdas = dividirLinea(linea);
    const numeroFila = indice + 2;
    if (celdas.length !== 4) {
      errores.push(`Fila ${numeroFila}: se esperan 4 columnas.`);
      return;
    }
    const [clave, nombre, apellidos, contrasenaInicial] = celdas;
    if (!clave || !nombre || !apellidos) {
      errores.push(`Fila ${numeroFila}: clave, nombre y apellidos son obligatorios.`);
      return;
    }
    if (contrasenaInicial.length < 8) {
      errores.push(`Fila ${numeroFila}: la contraseña inicial debe tener al menos 8 caracteres.`);
      return;
    }
    filas.push({ clave, nombre, apellidos, contrasenaInicial });
  });
  return { filas, errores };
}

@Component({
  selector: 'app-csv-import',
  imports: [ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatInputModule, CatalogosTableComponent],
  template: `
    <section class="card importador" aria-labelledby="titulo-importador">
      <h2 id="titulo-importador">Carga masiva de alumnos</h2>
      <p class="field-hint" id="ayuda-csv">
        El archivo debe tener exactamente estas columnas: <strong>{{ cabecera }}</strong>.
        Cada fila válida crea un alumno y su cuenta con el rol Alumno.
      </p>

      <form [formGroup]="formulario" (ngSubmit)="previsualizar()">
        <div class="field">
          <label for="archivo-csv">Archivo CSV</label>
          <input
            id="archivo-csv"
            type="file"
            accept=".csv,text/csv"
            (change)="leerArchivo($event)"
            aria-describedby="ayuda-csv"
          />
        </div>
        <mat-form-field appearance="outline" class="campo-csv">
          <mat-label>Contenido del CSV</mat-label>
          <textarea
            matInput
            formControlName="csv"
            rows="7"
            aria-describedby="ayuda-csv"
            placeholder="{{ cabecera }}"
          ></textarea>
          @if (formulario.controls.csv.invalid && formulario.controls.csv.touched) {
            <mat-error>Captura el contenido del CSV antes de continuar.</mat-error>
          }
        </mat-form-field>
        <div class="acciones">
          <button mat-flat-button color="primary" type="submit" [disabled]="guardando()">Previsualizar</button>
          <button mat-button type="button" (click)="limpiar()" [disabled]="guardando()">Limpiar</button>
        </div>
      </form>

      @if (erroresLocales().length) {
        <div class="notice notice--danger reporte" role="alert">
          <h3>Reporte de errores del archivo</h3>
          <ul>
            @for (error of erroresLocales(); track $index) {
              <li>{{ error }}</li>
            }
          </ul>
        </div>
      }

      @if (vistaPrevia()) {
        <div class="resultado">
          <h3>Vista previa</h3>
          <p class="notice notice--info">
            Se encontraron {{ filas().length }} filas válidas para importar. La contraseña aparece enmascarada y no se muestra después de guardar.
          </p>
          <app-catalogos-table
            [columns]="columnasVista"
            [rows]="filasVisibles()"
            [page]="pagina()"
            [pageSize]="tamanoPagina"
            [total]="filas().length"
            [sort]="orden()"
            [direccion]="direccion()"
            ariaLabel="Vista previa de alumnos del CSV"
            (pageChange)="pagina.set($event)"
            (sortChange)="cambiarOrden($event)"
          />
          @if (filas().length) {
            <button mat-flat-button color="primary" type="button" [disabled]="guardando()" (click)="importar()">
              Importar alumnos
            </button>
          }
        </div>
      }

      @if (resultado(); as reporte) {
        <div class="resultado" aria-live="polite">
          <h3>Resultado de la importación</h3>
          <p class="notice notice--info">
            Registros importados: {{ registrosValidos(reporte) }}. Registros con errores: {{ registrosInvalidos(reporte) }}.
          </p>
          <app-catalogos-table
            [columns]="columnasResultado"
            [rows]="filasResultado()"
            [page]="1"
            [pageSize]="tamanoPagina"
            [total]="filasResultado().length"
            [sort]="''"
            [direccion]="'asc'"
            ariaLabel="Reporte de errores de la importación"
          />
        </div>
      }
    </section>
  `,
  styles: [
    `
      .importador { margin-bottom: 1rem; }
      .campo-csv { width: 100%; margin-top: 0.75rem; }
      .acciones, .resultado { display: flex; flex-wrap: wrap; gap: 0.75rem; margin-top: 1rem; }
      .resultado { display: grid; gap: 0.75rem; justify-items: start; }
      .resultado app-catalogos-table { width: 100%; }
      .reporte ul { margin: 0.5rem 0 0; padding-left: 1.25rem; }
      h3 { margin: 0; font-size: 16px; }
      strong { color: var(--primary-dark); }
    `,
  ],
})
export class CsvImportComponent {
  @Output() readonly importado = new EventEmitter<void>();

  private readonly servicio = inject(CatalogosService);
  private readonly notificaciones = inject(NotificationService);

  readonly cabecera = CABECERA;
  readonly tamanoPagina = 10;
  readonly columnasVista: TableColumn[] = [
    { key: 'clave', header: 'Clave' },
    { key: 'nombre', header: 'Nombre' },
    { key: 'apellidos', header: 'Apellidos' },
    { key: 'contrasenaInicial', header: 'Contraseña inicial' },
  ];
  readonly columnasResultado: TableColumn[] = [
    { key: 'fila', header: 'Fila' },
    { key: 'estado', header: 'Estado' },
    { key: 'errores', header: 'Errores' },
  ];

  readonly formulario = new FormGroup({
    csv: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });

  readonly filas = signal<CsvAlumno[]>([]);
  readonly erroresLocales = signal<string[]>([]);
  readonly resultado = signal<CsvAlumnoResultado[] | null>(null);
  readonly vistaPrevia = signal(false);
  readonly guardando = signal(false);
  readonly pagina = signal(1);
  readonly orden = signal('clave');
  readonly direccion = signal<'asc' | 'desc'>('asc');

  readonly filasVista = computed<FilaCatalogo[]>(() =>
    this.filas().map((alumno) => ({
      clave: alumno.clave,
      nombre: alumno.nombre,
      apellidos: alumno.apellidos,
      contrasenaInicial: '••••••••',
    })),
  );

  readonly filasVisibles = computed(() => {
    const clave = this.orden();
    const factor = this.direccion() === 'asc' ? 1 : -1;
    const ordenadas = [...this.filasVista()].sort(
      (a, b) => String(a[clave] ?? '').localeCompare(String(b[clave] ?? ''), 'es') * factor,
    );
    const inicio = (this.pagina() - 1) * this.tamanoPagina;
    return ordenadas.slice(inicio, inicio + this.tamanoPagina);
  });

  readonly filasResultado = computed<FilaCatalogo[]>(() =>
    (this.resultado() ?? []).map((item) => ({
      fila: item.fila,
      estado: item.valido ? 'Válido' : 'Con error',
      errores: item.errores.join(' '),
    })),
  );

  previsualizar(): void {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
    const archivo = parsearCsv(this.formulario.controls.csv.value);
    this.filas.set(archivo.filas);
    this.erroresLocales.set(archivo.errores);
    this.resultado.set(null);
    this.vistaPrevia.set(true);
    this.pagina.set(1);
    if (!archivo.filas.length) {
      this.notificaciones.warning('No hay filas válidas para importar.');
    }
  }

  leerArchivo(evento: Event): void {
    void this.procesarArchivo(evento);
  }

  importar(): void {
    const alumnos = this.filas();
    if (!alumnos.length) {
      return;
    }
    this.guardando.set(true);
    this.servicio.importarAlumnos(alumnos).subscribe({
      next: (resultados) => {
        this.guardando.set(false);
        this.resultado.set(resultados);
        this.vistaPrevia.set(false);
        this.filas.set([]);
        this.formulario.reset({ csv: '' });
        const validos = this.registrosValidos(resultados);
        if (validos) {
          this.notificaciones.success(`Se importaron ${validos} alumnos correctamente.`);
          this.importado.emit();
        }
        if (this.registrosInvalidos(resultados)) {
          this.notificaciones.warning('Algunas filas no se importaron. Revisa el reporte de errores.');
        }
      },
      error: (error: unknown) => {
        this.guardando.set(false);
        this.notificaciones.error(mensajeError(error, 'No se pudo completar la importación.'));
      },
    });
  }

  limpiar(): void {
    this.formulario.reset({ csv: '' });
    this.filas.set([]);
    this.erroresLocales.set([]);
    this.resultado.set(null);
    this.vistaPrevia.set(false);
    this.pagina.set(1);
  }

  cambiarOrden(columna: string): void {
    if (this.orden() === columna) {
      this.direccion.update((direccion) => (direccion === 'asc' ? 'desc' : 'asc'));
    } else {
      this.orden.set(columna);
      this.direccion.set('asc');
    }
    this.pagina.set(1);
  }

  registrosValidos(resultados: CsvAlumnoResultado[]): number {
    return resultados.filter((item) => item.valido).length;
  }

  registrosInvalidos(resultados: CsvAlumnoResultado[]): number {
    return resultados.filter((item) => !item.valido).length;
  }

  private async procesarArchivo(evento: Event): Promise<void> {
    const entrada = evento.target as HTMLInputElement;
    const archivo = entrada.files?.[0];
    if (!archivo) {
      return;
    }
    const contenido = await archivo.text();
    this.formulario.controls.csv.setValue(contenido);
    entrada.value = '';
    this.previsualizar();
  }
}
