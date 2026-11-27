import { InjectionToken } from '@angular/core';
import { Observable } from 'rxjs';
import { Page, PageQuery } from '../models/api.models';
import {
  Alumno,
  BitacoraEntrada,
  BorradorEncuesta,
  CsvAlumno,
  CsvAlumnoResultado,
  ComentarioAnonimo,
  Cuenta,
  CuentaNueva,
  Cuestionario,
  CuestionarioEstado,
  CuestionarioInput,
  DetalleReporte,
  EnvioEncuesta,
  FormularioEncuesta,
  Grupo,
  GrupoDetalle,
  Imparticion,
  ImparticionDetalle,
  Materia,
  PreguntaInput,
  Profesor,
  PromedioMateria,
  ReporteConfiguracion,
  ReporteFiltros,
  ComparativoPunto,
  Sesion,
  SesionAutenticada,
  SesionFiltros,
  SesionInput,
  SesionLoteInput,
  UsuarioAutenticado,
} from '../models/domain.models';

export type Guardar<T extends { id: number }> = Omit<T, 'id'> & { id?: number };

export interface AuthApi {
  login(clave: string, contrasena: string): Observable<SesionAutenticada>;
  logout(): Observable<void>;
  perfil(): Observable<UsuarioAutenticado>;
  cambiarContrasena(actual: string, nueva: string): Observable<void>;
}

export interface CatalogosApi {
  profesores(query?: PageQuery): Observable<Page<Profesor>>;
  guardarProfesor(input: Guardar<Profesor>): Observable<Profesor>;
  bajaProfesor(id: number): Observable<void>;

  materias(query?: PageQuery): Observable<Page<Materia>>;
  guardarMateria(input: Guardar<Materia>): Observable<Materia>;
  bajaMateria(id: number): Observable<void>;

  grupos(query?: PageQuery): Observable<Page<Grupo>>;
  guardarGrupo(input: Guardar<Grupo>): Observable<Grupo>;
  bajaGrupo(id: number): Observable<void>;
  detalleGrupo(id: number): Observable<GrupoDetalle>;

  alumnos(query?: PageQuery): Observable<Page<Alumno>>;
  guardarAlumno(input: Guardar<Alumno>): Observable<Alumno>;
  bajaAlumno(id: number): Observable<void>;
  importarAlumnos(rows: CsvAlumno[]): Observable<CsvAlumnoResultado[]>;

  cuentas(query?: PageQuery): Observable<Page<Cuenta>>;
  crearCuenta(input: CuentaNueva): Observable<Cuenta>;
  restablecerContrasena(id: number): Observable<void>;
  desactivarCuenta(id: number): Observable<void>;

  inscripciones(grupoId: number): Observable<number[]>;
  inscribirAlumnos(grupoId: number, alumnoIds: number[]): Observable<void>;
  desinscribirAlumnos(grupoId: number, alumnoIds: number[]): Observable<void>;

  imparticiones(query?: PageQuery): Observable<Page<ImparticionDetalle>>;
  crearImparticion(input: Omit<Imparticion, 'id'>): Observable<Imparticion>;
  bajaImparticion(id: number): Observable<void>;
}

export interface ConsultaCuestionarios extends PageQuery {
  estado?: CuestionarioEstado;
}

export interface CuestionariosApi {
  listarCuestionarios(query?: ConsultaCuestionarios): Observable<Page<Cuestionario>>;
  obtenerCuestionario(id: number): Observable<Cuestionario>;
  crearCuestionario(input: CuestionarioInput): Observable<Cuestionario>;
  guardarCuestionario(
    id: number,
    input: CuestionarioInput,
    preguntas: PreguntaInput[],
  ): Observable<Cuestionario>;
  duplicarCuestionario(id: number): Observable<Cuestionario>;
  cambiarEstadoCuestionario(id: number, estado: CuestionarioEstado): Observable<Cuestionario>;
}

export interface SesionesApi {
  listarSesiones(filtros?: SesionFiltros): Observable<Page<Sesion>>;
  obtenerSesion(id: number): Observable<Sesion>;
  crearSesion(input: SesionInput): Observable<Sesion>;
  crearSesionesLote(input: SesionLoteInput): Observable<Sesion[]>;
  abrirSesion(id: number): Observable<Sesion>;
  cerrarSesion(id: number, automatico?: boolean): Observable<Sesion>;
  bitacoraSesion(id: number): Observable<BitacoraEntrada[]>;
  horaServidor(): Observable<string>;
}

export interface EncuestaApi {
  cargarFormularioEncuesta(): Observable<FormularioEncuesta>;
  enviarEncuesta(envio: EnvioEncuesta): Observable<{ encuestasRegistradas: number }>;
  sesionAbierta(sesionId: number): Observable<boolean>;
}

export interface BorradorApi {
  clave(grupoId: number, sesionIds: number[]): string;
  leer(clave: string): BorradorEncuesta | null;
  guardar(clave: string, borrador: BorradorEncuesta): void;
  limpiar(clave: string): void;
}

export interface ReportesApi {
  configuracionReportes(): Observable<ReporteConfiguracion>;
  resumenProfesor(): Observable<PromedioMateria[]>;
  resumenGeneral(filtros?: ReporteFiltros): Observable<PromedioMateria[]>;
  detalleReporte(sesionId: number): Observable<DetalleReporte>;
  comparativo(filtros?: ReporteFiltros): Observable<ComparativoPunto[]>;
  comentariosReporte(sesionId: number): Observable<ComentarioAnonimo[]>;
}

export const AUTH_API = new InjectionToken<AuthApi>('AuthApi');
export const CATALOGOS_API = new InjectionToken<CatalogosApi>('CatalogosApi');
export const CUESTIONARIOS_API = new InjectionToken<CuestionariosApi>('CuestionariosApi');
export const SESIONES_API = new InjectionToken<SesionesApi>('SesionesApi');
export const ENCUESTA_API = new InjectionToken<EncuestaApi>('EncuestaApi');
export const BORRADOR_API = new InjectionToken<BorradorApi>('BorradorApi');
export const REPORTES_API = new InjectionToken<ReportesApi>('ReportesApi');
