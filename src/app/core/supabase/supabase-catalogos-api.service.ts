import { inject, Injectable } from '@angular/core';
import { from, map, Observable } from 'rxjs';
import { CatalogosApi, Guardar } from '../api/api.tokens';
import { MockApisService } from '../mock/mock-apis.service';
import { Page, PageQuery } from '../models/api.models';
import {
  Alumno,
  CsvAlumno,
  CsvAlumnoResultado,
  Cuenta,
  CuentaNueva,
  Grupo,
  GrupoDetalle,
  Imparticion,
  ImparticionDetalle,
  Materia,
  Profesor,
} from '../models/domain.models';
import { SupabaseService } from '../services/supabase.service';

type Fila = Record<string, unknown>;

const SELECT_IMPARTICION =
  'id_imparticion, id_grupo, id_profesor, id_materia, grupo(clave), profesor(nombre, apellidos), materia(nombre)';

@Injectable()
export class SupabaseCatalogosApi implements CatalogosApi {
  private readonly sb = inject(SupabaseService).client;
  private readonly mock = inject(MockApisService);

  // ───────────── PROFESORES ─────────────
  profesores(query: PageQuery = {}): Observable<Page<Profesor>> {
    return from(this.listarProfesores()).pipe(map((items) => this.paginar(items, query)));
  }

  guardarProfesor(input: Guardar<Profesor>): Observable<Profesor> {
    return from(this.guardarProfesorAsync(input));
  }

  bajaProfesor(id: number): Observable<void> {
    return from(this.borrar('profesor', 'id_profesor', id));
  }

  private async listarProfesores(): Promise<Profesor[]> {
    const { data, error } = await this.sb.from('profesor').select('*').order('id_profesor');
    if (error) throw this.error(error);
    return (data ?? []).map((fila: Fila) => this.aProfesor(fila));
  }

  private async guardarProfesorAsync(input: Guardar<Profesor>): Promise<Profesor> {
    const fila = { nombre: input.nombre, apellidos: input.apellidos, rol: 'profesor' };
    const consulta = input.id
      ? this.sb.from('profesor').update(fila).eq('id_profesor', input.id)
      : this.sb.from('profesor').insert(fila);
    const { data, error } = await consulta.select().single();
    if (error) throw this.error(error);
    return this.aProfesor(data);
  }

   private aProfesor(fila: Fila): Profesor {
    const id = Number(fila['id_profesor']);
    return {
      id,
      nombre: String(fila['nombre'] ?? ''),
      apellidos: String(fila['apellidos'] ?? ''),
      clave: `P${String(id).padStart(3, '0')}`,
      activo: true,
      cuentaId: fila['id_cuenta'] ? Number(fila['id_cuenta']) : undefined,
    };
  }
  // ───────────── MATERIAS ─────────────
  materias(query: PageQuery = {}): Observable<Page<Materia>> {
    return from(this.listarMaterias()).pipe(map((items) => this.paginar(items, query)));
  }

  guardarMateria(input: Guardar<Materia>): Observable<Materia> {
    return from(this.guardarMateriaAsync(input));
  }

  bajaMateria(id: number): Observable<void> {
    return from(this.borrar('materia', 'id_materia', id));
  }

  private async listarMaterias(): Promise<Materia[]> {
    const { data, error } = await this.sb.from('materia').select('*').order('id_materia');
    if (error) throw this.error(error);
    return (data ?? []).map((fila: Fila) => this.aMateria(fila));
  }

  private async guardarMateriaAsync(input: Guardar<Materia>): Promise<Materia> {
    const fila = { nombre: input.nombre };
    const consulta = input.id
      ? this.sb.from('materia').update(fila).eq('id_materia', input.id)
      : this.sb.from('materia').insert(fila);
    const { data, error } = await consulta.select().single();
    if (error) throw this.error(error);
    return this.aMateria(data);
  }

  private aMateria(fila: Fila): Materia {
    const id = Number(fila['id_materia']);
    return {
      id,
      nombre: String(fila['nombre'] ?? ''),
      clave: `M${String(id).padStart(3, '0')}`,
      activo: true,
    };
  }
  // ───────────── GRUPOS ─────────────
  grupos(query: PageQuery = {}): Observable<Page<Grupo>> {
    return from(this.listarGrupos()).pipe(map((items) => this.paginar(items, query)));
  }

  guardarGrupo(input: Guardar<Grupo>): Observable<Grupo> {
    return from(this.guardarGrupoAsync(input));
  }

  bajaGrupo(id: number): Observable<void> {
    return from(this.borrar('grupo', 'id_grupo', id));
  }

  detalleGrupo(id: number): Observable<GrupoDetalle> {
    return from(this.detalleGrupoAsync(id));
  }

  private async listarGrupos(): Promise<Grupo[]> {
    const { data, error } = await this.sb.from('grupo').select('*').order('id_grupo');
    if (error) throw this.error(error);
    return (data ?? []).map((fila: Fila) => this.aGrupo(fila));
  }

  private async guardarGrupoAsync(input: Guardar<Grupo>): Promise<Grupo> {
    const fila = { clave: input.clave };
    const consulta = input.id
      ? this.sb.from('grupo').update(fila).eq('id_grupo', input.id)
      : this.sb.from('grupo').insert(fila);
    const { data, error } = await consulta.select().single();
    if (error) throw this.error(error);
    return this.aGrupo(data);
  }

  private async detalleGrupoAsync(id: number): Promise<GrupoDetalle> {
    const { data: grupo, error } = await this.sb
      .from('grupo')
      .select('*')
      .eq('id_grupo', id)
      .single();
    if (error || !grupo) throw new Error('No se encontró el grupo.');

    const { data, error: errorImp } = await this.sb
      .from('imparticion')
      .select(SELECT_IMPARTICION)
      .eq('id_grupo', id);
    if (errorImp) throw this.error(errorImp);

    const profesores = (data ?? [])
      .map((fila: Fila) => this.aImparticion(fila))
      .map((imp: ImparticionDetalle) => ({
        profesorId: imp.profesorId,
        profesorNombre: imp.profesor,
        materiaId: imp.materiaId,
        materiaNombre: imp.materia,
      }));

    // Los alumnos se conectarán en una etapa siguiente.
    return { grupo: this.aGrupo(grupo), profesores, alumnos: [] };
  }

  private aGrupo(fila: Fila): Grupo {
    const clave = String(fila['clave'] ?? '');
    return { id: Number(fila['id_grupo']), clave, nombre: clave, activo: true };
  }

  // ───────────── IMPARTICIONES ─────────────
  imparticiones(query: PageQuery = {}): Observable<Page<ImparticionDetalle>> {
    return from(this.listarImparticiones()).pipe(map((items) => this.paginar(items, query)));
  }

  crearImparticion(input: Omit<Imparticion, 'id'>): Observable<Imparticion> {
    return from(this.crearImparticionAsync(input));
  }

  bajaImparticion(id: number): Observable<void> {
    return from(this.borrar('imparticion', 'id_imparticion', id));
  }

  private async listarImparticiones(): Promise<ImparticionDetalle[]> {
    const { data, error } = await this.sb
      .from('imparticion')
      .select(SELECT_IMPARTICION)
      .order('id_imparticion');
    if (error) throw this.error(error);
    return (data ?? []).map((fila: Fila) => this.aImparticion(fila));
  }

  private async crearImparticionAsync(input: Omit<Imparticion, 'id'>): Promise<Imparticion> {
    const { count, error: errorConteo } = await this.sb
      .from('imparticion')
      .select('id_imparticion', { count: 'exact', head: true })
      .eq('id_grupo', input.grupoId)
      .eq('id_profesor', input.profesorId)
      .eq('id_materia', input.materiaId);
    if (errorConteo) throw this.error(errorConteo);
    if ((count ?? 0) > 0) {
      throw new Error('Ya existe una impartición con ese grupo, profesor y materia.');
    }

    const { data, error } = await this.sb
      .from('imparticion')
      .insert({
        id_grupo: input.grupoId,
        id_profesor: input.profesorId,
        id_materia: input.materiaId,
      })
      .select()
      .single();
    if (error) throw this.error(error);
    return {
      id: Number(data['id_imparticion']),
      grupoId: input.grupoId,
      profesorId: input.profesorId,
      materiaId: input.materiaId,
      activo: true,
    };
  }

  private aImparticion(fila: Fila): ImparticionDetalle {
    const grupo = fila['grupo'] as Fila | null;
    const profesor = fila['profesor'] as Fila | null;
    const materia = fila['materia'] as Fila | null;
    return {
      id: Number(fila['id_imparticion']),
      grupoId: Number(fila['id_grupo']),
      profesorId: Number(fila['id_profesor']),
      materiaId: Number(fila['id_materia']),
      activo: true,
      grupo: String(grupo?.['clave'] ?? ''),
      profesor: profesor
        ? `${String(profesor['nombre'] ?? '')} ${String(profesor['apellidos'] ?? '')}`.trim()
        : '',
      materia: String(materia?.['nombre'] ?? ''),
    };
  }

  // ───────────── TODAVÍA EN MOCK (etapa siguiente) ─────────────
  alumnos(query?: PageQuery): Observable<Page<Alumno>> {
    return this.mock.alumnos(query);
  }
  guardarAlumno(input: Guardar<Alumno>): Observable<Alumno> {
    return this.mock.guardarAlumno(input);
  }
  bajaAlumno(id: number): Observable<void> {
    return this.mock.bajaAlumno(id);
  }
  importarAlumnos(rows: CsvAlumno[]): Observable<CsvAlumnoResultado[]> {
    return this.mock.importarAlumnos(rows);
  }
  cuentas(query?: PageQuery): Observable<Page<Cuenta>> {
    return this.mock.cuentas(query);
  }
  crearCuenta(input: CuentaNueva): Observable<Cuenta> {
    return this.mock.crearCuenta(input);
  }
  restablecerContrasena(id: number): Observable<void> {
    return this.mock.restablecerContrasena(id);
  }
  desactivarCuenta(id: number): Observable<void> {
    return this.mock.desactivarCuenta(id);
  }
  inscripciones(grupoId: number): Observable<number[]> {
    return this.mock.inscripciones(grupoId);
  }
  inscribirAlumnos(grupoId: number, alumnoIds: number[]): Observable<void> {
    return this.mock.inscribirAlumnos(grupoId, alumnoIds);
  }
  desinscribirAlumnos(grupoId: number, alumnoIds: number[]): Observable<void> {
    return this.mock.desinscribirAlumnos(grupoId, alumnoIds);
  }

  // ───────────── UTILIDADES ─────────────
  private async borrar(tabla: string, columna: string, id: number): Promise<void> {
    const { error } = await this.sb.from(tabla).delete().eq(columna, id);
    if (error) throw this.error(error);
  }

  private error(e: { message: string; code?: string }): Error {
    return new Error(
      e.code === '23503'
        ? 'No se puede eliminar: tiene registros relacionados.'
        : e.message,
    );
  }

  private paginar<T>(items: T[], query: PageQuery): Page<T> {
    const busqueda = query.busqueda?.trim().toLowerCase() ?? '';
    let filtrados = busqueda
      ? items.filter((item) => JSON.stringify(item).toLowerCase().includes(busqueda))
      : [...items];
    if (query.orden) {
      const clave = query.orden;
      const factor = query.direccion === 'desc' ? -1 : 1;
      const comparador = new Intl.Collator('es', { numeric: true, sensitivity: 'base' });
      filtrados = [...filtrados].sort((a, b) => {
        const valorA = (a as unknown as Record<string, unknown>)[clave];
        const valorB = (b as unknown as Record<string, unknown>)[clave];
        if (typeof valorA === 'number' && typeof valorB === 'number') {
          return (valorA - valorB) * factor;
        }
        return comparador.compare(String(valorA ?? ''), String(valorB ?? '')) * factor;
      });
    }
    const pagina = query.page ?? 1;
    const tamano = query.pageSize ?? 20;
    const inicio = (pagina - 1) * tamano;
    return {
      items: filtrados.slice(inicio, inicio + tamano),
      total: filtrados.length,
      page: pagina,
      pageSize: tamano,
    };
  }
}