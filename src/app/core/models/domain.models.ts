export type Role = 'ALUMNO' | 'PROFESOR' | 'ADMIN';

export interface UsuarioAutenticado {
  id: number;
  clave: string;
  nombre: string;
  rol: Role;
  grupoId?: number;
}

export interface SesionAutenticada {
  token: string;
  usuario: UsuarioAutenticado;
  expiraEn: string;
}

export interface Profesor {
  id: number;
  nombre: string;
  apellidos: string;
  clave: string;
  activo: boolean;
  cuentaId?: number;
}

export interface Materia {
  id: number;
  nombre: string;
  clave: string;
  activo: boolean;
}

export interface Grupo {
  id: number;
  clave: string;
  nombre: string;
  activo: boolean;
}

export interface Alumno {
  id: number;
  clave: string;
  nombre: string;
  apellidos: string;
  activo: boolean;
  cuentaId?: number;
}

export interface Cuenta {
  id: number;
  clave: string;
  rol: Role;
  personaId: number;
  activa: boolean;
}

export interface CuentaNueva {
  clave: string;
  contrasenaInicial: string;
  rol: Role;
  personaId: number;
}

export interface Inscripcion {
  id: number;
  alumnoId: number;
  grupoId: number;
}

export interface Imparticion {
  id: number;
  grupoId: number;
  profesorId: number;
  materiaId: number;
  activo: boolean;
}

export interface ProfesorMateria {
  profesorId: number;
  profesorNombre: string;
  materiaId: number;
  materiaNombre: string;
}

export interface GrupoDetalle {
  grupo: Grupo;
  profesores: ProfesorMateria[];
  alumnos: Alumno[];
}

export interface CsvAlumno {
  clave: string;
  nombre: string;
  apellidos: string;
  contrasenaInicial: string;
}

export interface CsvAlumnoResultado {
  fila: number;
  valido: boolean;
  errores: string[];
}

export interface Pregunta {
  id: number;
  codigo: string;
  texto: string;
  orden: number;
}

export type CuestionarioEstado = 'BORRADOR' | 'ACTIVO' | 'ARCHIVADO';

export interface Cuestionario {
  id: number;
  nombre: string;
  version: number;
  estado: CuestionarioEstado;
  usadoEnSesion: boolean;
  preguntas: Pregunta[];
}

export interface CuestionarioInput {
  nombre: string;
  version: number;
  estado?: CuestionarioEstado;
}

export interface PreguntaInput {
  texto: string;
  orden: number;
}

export type SesionEstado = 'PROGRAMADA' | 'ABIERTA' | 'CERRADA';

export interface Sesion {
  id: number;
  imparticionId: number;
  cuestionarioId: number;
  codigoAcceso: string;
  inicio: string;
  fin: string;
  estado: SesionEstado;
  creadaPor: string;
  creadaEn: string;
  abiertaEn?: string;
  cerradaEn?: string;
  cierreAutomatico?: boolean;
  participantes: number;
  totalAlumnos: number;
}

export interface BitacoraEntrada {
  id: number;
  sesionId: number;
  accion: string;
  fecha: string;
  usuario: string;
}

export interface ImparticionDetalle extends Imparticion {
  grupo: string;
  profesor: string;
  materia: string;
}

export interface SesionFiltros {
  grupoId?: number;
  profesorId?: number;
  materiaId?: number;
  fecha?: string;
  estado?: SesionEstado;
  page?: number;
  pageSize?: number;
}

export interface SesionInput {
  imparticionId: number;
  cuestionarioId: number;
  inicio: string;
  fin: string;
}

export interface SesionLoteInput {
  grupoId: number;
  cuestionarioId: number;
  inicio: string;
  fin: string;
}

export interface SesionEncuesta {
  sesionId: number;
  profesorId: number;
  profesorNombre: string;
  materiaId: number;
  materiaNombre: string;
}

export interface FormularioEncuesta {
  grupoClave: string;
  sesiones: SesionEncuesta[];
  preguntas: Pregunta[];
}

export interface CalificacionEncuesta {
  sesionId: number;
  preguntaId: number;
  valor: number;
}

export interface ComentarioEncuesta {
  sesionId: number;
  texto: string;
}

export interface EnvioEncuesta {
  idempotenciaClave: string;
  calificaciones: CalificacionEncuesta[];
  comentarios: ComentarioEncuesta[];
}

export interface BorradorEncuesta {
  calificaciones: CalificacionEncuesta[];
  comentarios: ComentarioEncuesta[];
  guardadoEn: string;
}

export interface PromedioMateria {
  sesionId: number;
  profesor: string;
  materia: string;
  grupo: string;
  fechaSesion: string;
  encuestas: number;
  promedio: number;
}

export interface PromedioPregunta {
  codigo: string;
  promedio: number;
}

export interface ComentarioAnonimo {
  texto: string;
}

export interface DetalleReporte {
  encuestas: number;
  promedioGeneral: number;
  porPregunta: PromedioPregunta[];
  comentarios: ComentarioAnonimo[];
}

export interface ComparativoPunto {
  etiqueta: string;
  promedio: number;
}

export interface ReporteFiltros {
  periodo?: string;
  grupoId?: number;
  profesorId?: number;
  materiaId?: number;
}

export interface ReporteConfiguracion {
  minimoEncuestas: number;
  umbralBajo: number;
}

export interface AppError {
  status: number;
  message: string;
}
