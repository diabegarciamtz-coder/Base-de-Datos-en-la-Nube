import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { CATALOGOS_API, Guardar } from '../../core/api/api.tokens';
import { Page, PageQuery } from '../../core/models/api.models';
import {
  Alumno,
  Cuenta,
  CuentaNueva,
  CsvAlumno,
  CsvAlumnoResultado,
  Grupo,
  GrupoDetalle,
  Imparticion,
  ImparticionDetalle,
  Materia,
  Profesor,
} from '../../core/models/domain.models';

@Injectable({ providedIn: 'root' })
export class CatalogosService {
  private readonly api = inject(CATALOGOS_API);

  profesores(query: PageQuery = {}): Observable<Page<Profesor>> {
    return this.api.profesores(query);
  }

  guardarProfesor(input: Guardar<Profesor>): Observable<Profesor> {
    return this.api.guardarProfesor(input);
  }

  bajaProfesor(id: number): Observable<void> {
    return this.api.bajaProfesor(id);
  }

  materias(query: PageQuery = {}): Observable<Page<Materia>> {
    return this.api.materias(query);
  }

  guardarMateria(input: Guardar<Materia>): Observable<Materia> {
    return this.api.guardarMateria(input);
  }

  bajaMateria(id: number): Observable<void> {
    return this.api.bajaMateria(id);
  }

  grupos(query: PageQuery = {}): Observable<Page<Grupo>> {
    return this.api.grupos(query);
  }

  guardarGrupo(input: Guardar<Grupo>): Observable<Grupo> {
    return this.api.guardarGrupo(input);
  }

  bajaGrupo(id: number): Observable<void> {
    return this.api.bajaGrupo(id);
  }

  detalleGrupo(id: number): Observable<GrupoDetalle> {
    return this.api.detalleGrupo(id);
  }

  alumnos(query: PageQuery = {}): Observable<Page<Alumno>> {
    return this.api.alumnos(query);
  }

  guardarAlumno(input: Guardar<Alumno>): Observable<Alumno> {
    return this.api.guardarAlumno(input);
  }

  bajaAlumno(id: number): Observable<void> {
    return this.api.bajaAlumno(id);
  }

  importarAlumnos(alumnos: CsvAlumno[]): Observable<CsvAlumnoResultado[]> {
    return this.api.importarAlumnos(alumnos);
  }

  cuentas(query: PageQuery = {}): Observable<Page<Cuenta>> {
    return this.api.cuentas(query);
  }

  crearCuenta(input: CuentaNueva): Observable<Cuenta> {
    return this.api.crearCuenta(input);
  }

  restablecerContrasena(id: number): Observable<void> {
    return this.api.restablecerContrasena(id);
  }

  desactivarCuenta(id: number): Observable<void> {
    return this.api.desactivarCuenta(id);
  }

  inscripciones(grupoId: number): Observable<number[]> {
    return this.api.inscripciones(grupoId);
  }

  inscribirAlumnos(grupoId: number, alumnoIds: number[]): Observable<void> {
    return this.api.inscribirAlumnos(grupoId, alumnoIds);
  }

  desinscribirAlumnos(grupoId: number, alumnoIds: number[]): Observable<void> {
    return this.api.desinscribirAlumnos(grupoId, alumnoIds);
  }

  imparticiones(query: PageQuery = {}): Observable<Page<ImparticionDetalle>> {
    return this.api.imparticiones(query);
  }

  crearImparticion(input: Omit<Imparticion, 'id'>): Observable<Imparticion> {
    return this.api.crearImparticion(input);
  }

  bajaImparticion(id: number): Observable<void> {
    return this.api.bajaImparticion(id);
  }
}
