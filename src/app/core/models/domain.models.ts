// =====================================================================
// Modelos del dominio de evaluación docente.
//
// El sistema tiene dos únicos actores:
//   · Panel administrativo: inicia sesión con correo y contraseña (admin_perfil).
//   · Alumno: anónimo, entra con la clave de su grupo.
//
// Los nombres de propiedades siguen el esquema de la base de datos para
// que las respuestas de la API se puedan usar sin traducción manual.
// =====================================================================

// ---------------------------------------------------------------------
// AdministraciÃ³n
// ---------------------------------------------------------------------
export interface AdminPerfil {
  id: string;
  email?: string;
  nombre: string;
  activo: boolean;
  creado_en?: string;
}

// ---------------------------------------------------------------------
// CatÃ¡logo acadÃ©mico
// ---------------------------------------------------------------------
export interface Materia {
  id_materia: number;
  nombre: string;
  activo: boolean;
}

export interface Profesor {
  id_profesor: number;
  nombre: string;
  apellidos: string;
  activo: boolean;
}

export interface Grupo {
  id_grupo: number;
  clave: string;
  num_alumnos: number;
  activo: boolean;
}

export interface Imparticion {
  id_imparticion: number;
  id_grupo: number;
  id_profesor: number;
  id_materia: number;
  activo: boolean;
}

export interface ImparticionDetalle extends Imparticion {
  grupo: string;
  profesor: string;
  materia: string;
}

// ---------------------------------------------------------------------
// Cuestionario
// ---------------------------------------------------------------------
export type CuestionarioEstado = 'borrador' | 'activo' | 'archivado';

export interface Cuestionario {
  id_cuestionario: number;
  nombre: string;
  version: number;
  estado: CuestionarioEstado;
  creado_en?: string;
  preguntas?: Pregunta[];
}

export interface Pregunta {
  id_pregunta: number;
  id_cuestionario: number;
  numero: number;
  texto: string;
}

export interface PreguntaInput {
  numero: number;
  texto: string;
}

// ---------------------------------------------------------------------
// Ventana de evaluaciÃ³n
// ---------------------------------------------------------------------
export type SesionEstado = 'programada' | 'abierta' | 'cerrada';

export interface SesionResumen {
  id_sesion: number;
  id_grupo: number;
  grupo: string;
  num_alumnos: number;
  id_cuestionario: number;
  cuestionario: string;
  inicio: string;
  fin: string;
  fecha: string;
  estado: SesionEstado;
  contador_participantes: number;
  enviadas: number;
  creada_en?: string;
  abierta_en?: string | null;
  cerrada_en?: string | null;
}

export interface ParticipacionResumen {
  id_participacion: number;
  id_sesion: number;
  id_grupo: number;
  grupo: string;
  numero: number;
  codigo: string;
  creada_en: string;
  enviada_en: string | null;
  enviada: boolean;
}

export interface SesionEvento {
  id_evento: number;
  id_sesion: number;
  accion: 'creada' | 'abierta' | 'cerrada';
  fecha: string;
  id_admin: string | null;
}

export interface NuevaSesion {
  id_grupo: number;
  id_cuestionario: number;
  inicio: string;
  fin: string;
}

// ---------------------------------------------------------------------
// Formulario anÃ³nimo
// ---------------------------------------------------------------------
export interface ProfesorFormulario {
  id_imparticion: number;
  profesor: string;
  materia: string;
}

export interface PreguntaFormulario {
  id_pregunta: number;
  numero: number;
  texto: string;
}

export interface FormularioSesion {
  sesiones: ProfesorFormulario[];
  preguntas: PreguntaFormulario[];
}

export interface DatosSesion {
  id_sesion: number;
  inicio: string;
  fin: string;
}

export interface RespuestaEntrada {
  id_imparticion: number;
  id_pregunta: number;
  puntuacion: number;
}

export interface ComentarioEntrada {
  id_imparticion: number;
  texto: string;
}

export interface EntradaSesion {
  ok: boolean;
  codigo: string;
  mensaje?: string;
  token?: string;
  numero?: number;
  participacion?: string;
  grupo?: string;
  num_alumnos?: number;
  sesion?: DatosSesion;
  formulario?: FormularioSesion;
}

export interface EstadoParticipacion {
  ok: boolean;
  codigo?: string;
  mensaje?: string;
  token?: string;
  numero?: number;
  participacion?: string;
  grupo?: string;
  num_alumnos?: number;
  enviada?: boolean;
  sesion_abierta?: boolean;
  sesion?: DatosSesion;
  formulario?: FormularioSesion;
}

export interface ResultadoEnvio {
  ok: boolean;
  codigo: string;
  mensaje?: string;
  participacion?: number;
  respuestas?: number;
}

// ---------------------------------------------------------------------
// Reportes
// ---------------------------------------------------------------------
export interface ReporteImparticion {
  id_sesion: number;
  id_grupo: number;
  grupo: string;
  num_alumnos: number;
  id_cuestionario: number;
  id_imparticion: number;
  id_profesor: number;
  profesor: string;
  id_materia: number;
  materia: string;
  fecha: string;
  inicio: string;
  fin: string;
  encuestas: number;
  promedio_general: number | null;
}

export interface ReporteAlumno {
  id_participacion: number;
  codigo: string;
  puntajes: Record<string, number>;
  promedio: number;
  comentario: string | null;
  id_sesion: number;
  id_grupo: number;
  id_imparticion: number;
  id_profesor: number;
  id_materia: number;
}

export interface ReportePregunta {
  id_sesion: number;
  id_grupo: number;
  id_imparticion: number;
  numero: number;
  promedio: number;
  respuestas: number;
}

export interface ComentarioEtiquetado {
  id_comentario: number;
  id_sesion: number;
  id_grupo: number;
  id_imparticion: number;
  id_profesor: number;
  id_materia: number;
  codigo: string;
  texto: string;
  texto_etiquetado: string;
}

export interface SeccionReporte {
  sesion: ReporteImparticion;
  alumnos: ReporteAlumno[];
  preguntas: ReportePregunta[];
  comentarios: ComentarioEtiquetado[];
}

export interface ReporteProfesor {
  id_profesor: number;
  profesor: string;
  secciones: SeccionReporte[];
  totalEncuestas: number;
  promedioGeneral: number | null;
}

export interface OpcionProfesor {
  id_profesor: number;
  profesor: string;
}

export interface FiltroReporte {
  idProfesor: number;
  idGrupo?: number;
  idSesion?: number;
  idCuestionario?: number;
}


