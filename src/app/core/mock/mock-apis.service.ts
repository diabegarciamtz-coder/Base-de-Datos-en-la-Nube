import { inject, Injectable } from '@angular/core';
import { Observable, of, throwError } from 'rxjs';
import { delay } from 'rxjs/operators';
import {
  AuthApi,
  AUTH_API,
  BORRADOR_API,
  CATALOGOS_API,
  CatalogosApi,
  CUESTIONARIOS_API,
  ConsultaCuestionarios,
  CuestionariosApi,
  ENCUESTA_API,
  EncuestaApi,
  Guardar,
  REPORTES_API,
  ReportesApi,
  SESIONES_API,
  SesionesApi,
} from '../api/api.tokens';
import { Page, PageQuery } from '../models/api.models';
import {
  Alumno,
  BitacoraEntrada,
  CsvAlumno,
  CsvAlumnoResultado,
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
  ComparativoPunto,
  ReporteConfiguracion,
  ComentarioAnonimo,
  Sesion,
  SesionAutenticada,
  SesionFiltros,
  SesionInput,
  SesionLoteInput,
  UsuarioAutenticado,
} from '../models/domain.models';
import { environment } from '../../../environments/environment';
import { LocalStorageBorradorApi } from './local-storage-borrador-api.service';
import { MockDatabase } from './mock-database.service';

const CLAVE_PATRON = /^[A-Za-z0-9._-]{3,30}$/;
const CONTRASENA_MINIMA = 8;

@Injectable()
export class MockApisService
  implements AuthApi, CatalogosApi, CuestionariosApi, SesionesApi, EncuestaApi, ReportesApi
{
  private readonly db = inject(MockDatabase);
  private usuarioActual: UsuarioAutenticado | null = null;
  private intentosFallidos = 0;
  private readonly clavesIdempotencia = new Map<string, string>();

  login(clave: string, contrasena: string): Observable<SesionAutenticada> {
    const formatoValido = CLAVE_PATRON.test(clave) && contrasena.length >= CONTRASENA_MINIMA;
    if (!formatoValido) {
      this.intentosFallidos += 1;
      return throwError(() => new Error('Clave o contraseña incorrectas')).pipe(delay(120));
    }

    this.intentosFallidos = 0;
    const rol = environment.mockRole;
    this.usuarioActual = {
      id: this.db.siguienteId(),
      clave,
      nombre: this.nombrePorRol(rol),
      rol,
      grupoId: environment.mockGrupoId,
    };
    return of({
      token: `mock-${this.db.siguienteId()}`,
      usuario: this.usuarioActual,
      expiraEn: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
    }).pipe(delay(120));
  }

  logout(): Observable<void> {
    this.usuarioActual = null;
    return of(void 0);
  }

  perfil(): Observable<UsuarioAutenticado> {
    return this.usuarioActual
      ? of(this.usuarioActual)
      : throwError(() => new Error('Sesión no activa'));
  }

  cambiarContrasena(actual: string, nueva: string): Observable<void> {
    if (actual.length < CONTRASENA_MINIMA || nueva.length < CONTRASENA_MINIMA) {
      return throwError(() => new Error('La contraseña debe tener al menos 8 caracteres.'));
    }
    return of(void 0);
  }

  profesores(query: PageQuery = {}): Observable<Page<Profesor>> {
    return of(this.paginar(this.db.profesores.filter((item) => item.activo), query));
  }

  guardarProfesor(input: Guardar<Profesor>): Observable<Profesor> {
    const profesor: Profesor = {
      ...input,
      id: input.id ?? this.db.siguienteId(),
      activo: input.activo ?? true,
    };
    try {
      this.validarClaveUnica(this.db.profesores, profesor.clave, profesor.id, 'profesor');
    } catch (error) {
      return throwError(() => error);
    }
    this.upsert(this.db.profesores, profesor);
    return of(profesor);
  }

  bajaProfesor(id: number): Observable<void> {
    const profesor = this.db.profesores.find((item) => item.id === id);
    if (profesor) {
      profesor.activo = false;
    }
    return of(void 0);
  }

  materias(query: PageQuery = {}): Observable<Page<Materia>> {
    return of(this.paginar(this.db.materias.filter((item) => item.activo), query));
  }

  guardarMateria(input: Guardar<Materia>): Observable<Materia> {
    const materia: Materia = {
      ...input,
      id: input.id ?? this.db.siguienteId(),
      activo: input.activo ?? true,
    };
    try {
      this.validarClaveUnica(this.db.materias, materia.clave, materia.id, 'materia');
    } catch (error) {
      return throwError(() => error);
    }
    this.upsert(this.db.materias, materia);
    return of(materia);
  }

  bajaMateria(id: number): Observable<void> {
    const materia = this.db.materias.find((item) => item.id === id);
    if (materia) {
      materia.activo = false;
    }
    return of(void 0);
  }

  grupos(query: PageQuery = {}): Observable<Page<Grupo>> {
    return of(this.paginar(this.db.grupos.filter((item) => item.activo), query));
  }

  guardarGrupo(input: Guardar<Grupo>): Observable<Grupo> {
    const grupo: Grupo = {
      ...input,
      id: input.id ?? this.db.siguienteId(),
      activo: input.activo ?? true,
    };
    if (this.db.grupos.some((item) => item.clave === grupo.clave && item.id !== grupo.id)) {
      return throwError(() => new Error('Ya existe un grupo con esa clave.'));
    }
    this.upsert(this.db.grupos, grupo);
    return of(grupo);
  }

  bajaGrupo(id: number): Observable<void> {
    const grupo = this.db.grupos.find((item) => item.id === id);
    if (grupo) {
      grupo.activo = false;
    }
    return of(void 0);
  }

  detalleGrupo(id: number): Observable<GrupoDetalle> {
    const grupo = this.db.grupos.find((item) => item.id === id);
    if (!grupo) {
      return throwError(() => new Error('No se encontró el grupo.'));
    }
    const imparticiones = this.db.imparticiones.filter((item) => item.grupoId === id && item.activo);
    const profesores = imparticiones.map((imparticion) => ({
      profesorId: imparticion.profesorId,
      profesorNombre: this.nombreProfesor(imparticion.profesorId),
      materiaId: imparticion.materiaId,
      materiaNombre: this.nombreMateria(imparticion.materiaId),
    }));
    const alumnoIds = new Set(
      this.db.inscripciones.filter((item) => item.grupoId === id).map((item) => item.alumnoId),
    );
    const alumnos = this.db.alumnos.filter((item) => alumnoIds.has(item.id) && item.activo);
    return of({ grupo, profesores, alumnos });
  }

  alumnos(query: PageQuery = {}): Observable<Page<Alumno>> {
    return of(this.paginar(this.db.alumnos.filter((item) => item.activo), query));
  }

  guardarAlumno(input: Guardar<Alumno>): Observable<Alumno> {
    const alumno: Alumno = {
      ...input,
      id: input.id ?? this.db.siguienteId(),
      activo: input.activo ?? true,
    };
    try {
      this.validarClaveUnica(this.db.alumnos, alumno.clave, alumno.id, 'alumno');
    } catch (error) {
      return throwError(() => error);
    }
    this.upsert(this.db.alumnos, alumno);
    return of(alumno);
  }

  bajaAlumno(id: number): Observable<void> {
    const alumno = this.db.alumnos.find((item) => item.id === id);
    if (alumno) {
      alumno.activo = false;
    }
    return of(void 0);
  }

  importarAlumnos(rows: CsvAlumno[]): Observable<CsvAlumnoResultado[]> {
    const resultados: CsvAlumnoResultado[] = rows.map((fila, indice) => {
      const errores: string[] = [];
      if (!fila.clave) errores.push('La clave es obligatoria.');
      if (!fila.nombre) errores.push('El nombre es obligatorio.');
      if (!fila.apellidos) errores.push('Los apellidos son obligatorios.');
      if (fila.contrasenaInicial.length < CONTRASENA_MINIMA) {
        errores.push('La contraseña inicial debe tener al menos 8 caracteres.');
      }
      if (this.db.alumnos.some((item) => item.clave === fila.clave)) {
        errores.push('Ya existe un alumno con esa clave.');
      }
      if (errores.length === 0) {
        const alumno = this.guardarAlumnoSincronico({
          clave: fila.clave,
          nombre: fila.nombre,
          apellidos: fila.apellidos,
          activo: true,
        });
        this.crearCuentaSincronica({
          clave: fila.clave,
          contrasenaInicial: fila.contrasenaInicial,
          rol: 'ALUMNO',
          personaId: alumno.id,
        });
      }
      return { fila: indice + 2, valido: errores.length === 0, errores };
    });
    return of(resultados);
  }

  cuentas(query: PageQuery = {}): Observable<Page<Cuenta>> {
    return of(this.paginar(this.db.cuentas, query));
  }

  crearCuenta(input: CuentaNueva): Observable<Cuenta> {
    try {
      return of(this.crearCuentaSincronica(input));
    } catch (error) {
      return throwError(() => error);
    }
  }

  restablecerContrasena(id: number): Observable<void> {
    return this.db.cuentas.some((item) => item.id === id)
      ? of(void 0)
      : throwError(() => new Error('No se encontró la cuenta.'));
  }

  desactivarCuenta(id: number): Observable<void> {
    const cuenta = this.db.cuentas.find((item) => item.id === id);
    if (!cuenta) {
      return throwError(() => new Error('No se encontró la cuenta.'));
    }
    cuenta.activa = false;
    return of(void 0);
  }

  inscripciones(grupoId: number): Observable<number[]> {
    return of(
      this.db.inscripciones.filter((item) => item.grupoId === grupoId).map((item) => item.alumnoId),
    );
  }

  inscribirAlumnos(grupoId: number, alumnoIds: number[]): Observable<void> {
    for (const alumnoId of alumnoIds) {
      const existe = this.db.inscripciones.some(
        (item) => item.grupoId === grupoId && item.alumnoId === alumnoId,
      );
      if (!existe) {
        this.db.inscripciones.push({
          id: this.db.siguienteId(),
          grupoId,
          alumnoId,
        });
      }
    }
    return of(void 0);
  }

  desinscribirAlumnos(grupoId: number, alumnoIds: number[]): Observable<void> {
    this.db.inscripciones = this.db.inscripciones.filter(
      (item) => !(item.grupoId === grupoId && alumnoIds.includes(item.alumnoId)),
    );
    return of(void 0);
  }

  imparticiones(query: PageQuery = {}): Observable<Page<ImparticionDetalle>> {
    const detalles: ImparticionDetalle[] = this.db.imparticiones
      .filter((item) => item.activo)
      .map((item) => ({
        ...item,
        grupo: this.db.grupos.find((grupo) => grupo.id === item.grupoId)?.clave ?? '',
        profesor: this.nombreProfesor(item.profesorId),
        materia: this.nombreMateria(item.materiaId),
      }));
    return of(this.paginar(detalles, query));
  }

  crearImparticion(input: Omit<Imparticion, 'id'>): Observable<Imparticion> {
    const duplicado = this.db.imparticiones.some(
      (item) =>
        item.activo &&
        item.grupoId === input.grupoId &&
        item.profesorId === input.profesorId &&
        item.materiaId === input.materiaId,
    );
    if (duplicado) {
      return throwError(() => new Error('Ya existe una impartición con ese grupo, profesor y materia.'));
    }
    const imparticion: Imparticion = { ...input, id: this.db.siguienteId() };
    this.db.imparticiones.push(imparticion);
    return of(imparticion);
  }

  bajaImparticion(id: number): Observable<void> {
    const imparticion = this.db.imparticiones.find((item) => item.id === id);
    if (imparticion) {
      imparticion.activo = false;
    }
    return of(void 0);
  }

  listarCuestionarios(query: ConsultaCuestionarios = {}): Observable<Page<Cuestionario>> {
    const items = query.estado
      ? this.db.cuestionarios.filter((item) => item.estado === query.estado)
      : this.db.cuestionarios;
    return of(this.paginar(items, query));
  }

  obtenerCuestionario(id: number): Observable<Cuestionario> {
    const cuestionario = this.db.cuestionarios.find((item) => item.id === id);
    return cuestionario
      ? of(cuestionario)
      : throwError(() => new Error('No se encontró el cuestionario.'));
  }

  crearCuestionario(input: CuestionarioInput): Observable<Cuestionario> {
    const error = this.validarDatosCuestionario(input);
    if (error) {
      return throwError(() => new Error(error));
    }
    const cuestionario: Cuestionario = {
      id: this.db.siguienteId(),
      nombre: input.nombre.trim(),
      version: input.version,
      estado: input.estado ?? 'BORRADOR',
      usadoEnSesion: false,
      preguntas: [],
    };
    this.db.cuestionarios.push(cuestionario);
    return of(cuestionario);
  }

  guardarCuestionario(
    id: number,
    input: CuestionarioInput,
    preguntas: PreguntaInput[],
  ): Observable<Cuestionario> {
    const cuestionario = this.db.cuestionarios.find((item) => item.id === id);
    if (!cuestionario) {
      return throwError(() => new Error('No se encontró el cuestionario.'));
    }
    if (cuestionario.usadoEnSesion) {
      return throwError(
        () => new Error('Este cuestionario ya está en uso. Duplícalo para crear una nueva versión.'),
      );
    }
    const error = this.validarDatosCuestionario(input, preguntas);
    if (error) {
      return throwError(() => new Error(error));
    }
    cuestionario.nombre = input.nombre.trim();
    cuestionario.version = input.version;
    cuestionario.estado = input.estado ?? cuestionario.estado;
    cuestionario.preguntas = preguntas.map((pregunta, indice) => ({
      id: this.db.siguienteId(),
      codigo: `P${indice + 1}`,
      texto: pregunta.texto.trim(),
      orden: indice + 1,
    }));
    return of(cuestionario);
  }

  duplicarCuestionario(id: number): Observable<Cuestionario> {
    const original = this.db.cuestionarios.find((item) => item.id === id);
    if (!original) {
      return throwError(() => new Error('No se encontró el cuestionario.'));
    }
    const copia: Cuestionario = {
      id: this.db.siguienteId(),
      nombre: original.nombre,
      version: original.version + 1,
      estado: 'BORRADOR',
      usadoEnSesion: false,
      preguntas: original.preguntas.map((pregunta) => ({
        ...pregunta,
        id: this.db.siguienteId(),
      })),
    };
    this.db.cuestionarios.push(copia);
    return of(copia);
  }

  cambiarEstadoCuestionario(id: number, estado: CuestionarioEstado): Observable<Cuestionario> {
    const cuestionario = this.db.cuestionarios.find((item) => item.id === id);
    if (!cuestionario) {
      return throwError(() => new Error('No se encontró el cuestionario.'));
    }
    if (cuestionario.usadoEnSesion) {
      return throwError(
        () => new Error('Este cuestionario ya está en uso. Duplícalo para crear una nueva versión.'),
      );
    }
    cuestionario.estado = estado;
    return of(cuestionario);
  }

  listarSesiones(filtros: SesionFiltros = {}): Observable<Page<Sesion>> {
    let sesiones = [...this.db.sesiones];
    if (filtros.grupoId !== undefined) {
      const imparticionIds = new Set(
        this.db.imparticiones
          .filter((item) => item.grupoId === filtros.grupoId)
          .map((item) => item.id),
      );
      sesiones = sesiones.filter((item) => imparticionIds.has(item.imparticionId));
    }
    if (filtros.profesorId !== undefined) {
      const imparticionIds = new Set(
        this.db.imparticiones
          .filter((item) => item.profesorId === filtros.profesorId)
          .map((item) => item.id),
      );
      sesiones = sesiones.filter((item) => imparticionIds.has(item.imparticionId));
    }
    if (filtros.materiaId !== undefined) {
      const imparticionIds = new Set(
        this.db.imparticiones
          .filter((item) => item.materiaId === filtros.materiaId)
          .map((item) => item.id),
      );
      sesiones = sesiones.filter((item) => imparticionIds.has(item.imparticionId));
    }
    if (filtros.fecha) {
      sesiones = sesiones.filter((item) => item.inicio.startsWith(filtros.fecha!));
    }
    if (filtros.estado) {
      sesiones = sesiones.filter((item) => item.estado === filtros.estado);
    }
    const pagina = filtros.page ?? 1;
    const tamano = filtros.pageSize ?? 20;
    const inicio = (pagina - 1) * tamano;
    return of({
      items: sesiones.slice(inicio, inicio + tamano),
      total: sesiones.length,
      page: pagina,
      pageSize: tamano,
    });
  }

  obtenerSesion(id: number): Observable<Sesion> {
    const sesion = this.db.sesiones.find((item) => item.id === id);
    return sesion ? of(sesion) : throwError(() => new Error('No se encontró la sesión.'));
  }

  crearSesion(input: SesionInput): Observable<Sesion> {
    try {
      return of(this.crearSesionSincronica(input));
    } catch (error) {
      return throwError(() => error);
    }
  }

  crearSesionesLote(input: SesionLoteInput): Observable<Sesion[]> {
    try {
      this.validarRango(input.inicio, input.fin);
      this.validarCuestionario(input.cuestionarioId);
      const imparticiones = this.db.imparticiones.filter(
        (item) => item.activo && item.grupoId === input.grupoId,
      );
      if (imparticiones.length === 0) {
        throw new Error('El grupo no tiene imparticiones registradas.');
      }
      for (const imparticion of imparticiones) {
        if (
          this.db.sesiones.some(
            (item) => item.imparticionId === imparticion.id && item.estado === 'ABIERTA',
          )
        ) {
          throw new Error('Ya hay una sesión abierta para una de las imparticiones del grupo.');
        }
      }
      const creadas = imparticiones.map((imparticion) =>
        this.crearSesionSincronica({
          imparticionId: imparticion.id,
          cuestionarioId: input.cuestionarioId,
          inicio: input.inicio,
          fin: input.fin,
        }),
      );
      return of(creadas);
    } catch (error) {
      return throwError(() => error);
    }
  }

  abrirSesion(id: number): Observable<Sesion> {
    const sesion = this.db.sesiones.find((item) => item.id === id);
    if (!sesion) {
      return throwError(() => new Error('No se encontró la sesión.'));
    }
    if (sesion.estado === 'ABIERTA') {
      return throwError(() => new Error('La sesión ya está abierta.'));
    }
    const solape = this.db.sesiones.some(
      (item) =>
        item.id !== id &&
        item.imparticionId === sesion.imparticionId &&
        item.estado === 'ABIERTA',
    );
    if (solape) {
      return throwError(() => new Error('Ya hay otra sesión abierta para esta impartición.'));
    }
    sesion.estado = 'ABIERTA';
    sesion.abiertaEn = new Date().toISOString();
    this.registrarBitacora(id, 'APERTURA');
    return of(sesion);
  }

  cerrarSesion(id: number, automatico = false): Observable<Sesion> {
    const sesion = this.db.sesiones.find((item) => item.id === id);
    if (!sesion) {
      return throwError(() => new Error('No se encontró la sesión.'));
    }
    if (sesion.estado === 'CERRADA') {
      return of(sesion);
    }
    sesion.estado = 'CERRADA';
    sesion.cerradaEn = new Date().toISOString();
    sesion.cierreAutomatico = automatico;
    this.registrarBitacora(
      id,
      automatico ? 'CIERRE AUTOMÁTICO' : 'CIERRE',
      automatico ? 'Sistema' : undefined,
    );
    return of(sesion);
  }

  bitacoraSesion(id: number): Observable<BitacoraEntrada[]> {
    return of(this.db.bitacora.filter((item) => item.sesionId === id));
  }

  horaServidor(): Observable<string> {
    return of(new Date().toISOString());
  }

  cargarFormularioEncuesta(): Observable<FormularioEncuesta> {
    const grupoId = this.usuarioActual?.grupoId ?? 0;
    const abiertas = this.obtenerSesionesAbiertas(grupoId);
    const sesiones = abiertas.map((sesion) => {
      const imparticion = this.db.imparticiones.find((item) => item.id === sesion.imparticionId);
      return {
        sesionId: sesion.id,
        profesorId: imparticion?.profesorId ?? 0,
        profesorNombre: imparticion ? this.nombreProfesor(imparticion.profesorId) : '',
        materiaId: imparticion?.materiaId ?? 0,
        materiaNombre: imparticion ? this.nombreMateria(imparticion.materiaId) : '',
      };
    });
    const cuestionarioId = abiertas[0]?.cuestionarioId ?? 0;
    const cuestionario = this.db.cuestionarios.find((item) => item.id === cuestionarioId);
    return of({
      grupoClave: this.db.grupos.find((item) => item.id === grupoId)?.clave ?? '',
      sesiones,
      preguntas: cuestionario?.preguntas ?? [],
    });
  }

  enviarEncuesta(envio: EnvioEncuesta): Observable<{ encuestasRegistradas: number }> {
    const huella = this.hashTexto(JSON.stringify(envio));
    const anterior = this.clavesIdempotencia.get(envio.idempotenciaClave);
    if (anterior !== undefined) {
      if (anterior !== huella) {
        return throwError(
          () => new Error('La clave de idempotencia ya fue usada con otro contenido.'),
        );
      }
      return of({
        encuestasRegistradas: new Set(envio.calificaciones.map((item) => item.sesionId)).size,
      });
    }
    const permitidas = new Set(
      this.obtenerSesionesAbiertas(this.usuarioActual?.grupoId ?? 0).map((item) => item.id),
    );
    if (permitidas.size === 0) {
      return throwError(() => new Error('No hay sesiones abiertas para tu grupo.'));
    }
    const sesionReferencia = this.db.sesiones.find((item) => permitidas.has(item.id));
    const cuestionario = this.db.cuestionarios.find(
      (item) => item.id === sesionReferencia?.cuestionarioId,
    );
    const preguntasPermitidas = new Set(cuestionario?.preguntas.map((item) => item.id) ?? []);
    if (envio.calificaciones.length !== permitidas.size * preguntasPermitidas.size) {
      return throwError(() => new Error('Debes calificar todas las preguntas de cada profesor.'));
    }
    const celdas = new Set<string>();
    for (const calificacion of envio.calificaciones) {
      const celda = `${calificacion.sesionId}:${calificacion.preguntaId}`;
      if (!permitidas.has(calificacion.sesionId)) {
        return throwError(() => new Error('Una sesión ya no está disponible.'));
      }
      if (!preguntasPermitidas.has(calificacion.preguntaId)) {
        return throwError(() => new Error('Hay una pregunta que no pertenece al cuestionario.'));
      }
      if (!Number.isInteger(calificacion.valor) || calificacion.valor < 1 || calificacion.valor > 10) {
        return throwError(() => new Error('Las puntuaciones deben estar entre 1 y 10.'));
      }
      if (celdas.has(celda)) {
        return throwError(() => new Error('Hay respuestas duplicadas.'));
      }
      celdas.add(celda);
    }
    const comentariosVistos = new Set<number>();
    for (const comentario of envio.comentarios) {
      if (!permitidas.has(comentario.sesionId) || comentario.texto.length > 500) {
        return throwError(() => new Error('Hay un comentario no válido.'));
      }
      if (comentariosVistos.has(comentario.sesionId)) {
        return throwError(() => new Error('Hay comentarios duplicados.'));
      }
      comentariosVistos.add(comentario.sesionId);
    }
    this.clavesIdempotencia.set(envio.idempotenciaClave, huella);
    return of({
      encuestasRegistradas: new Set(envio.calificaciones.map((item) => item.sesionId)).size,
    });
  }

  sesionAbierta(sesionId: number): Observable<boolean> {
    if (!Number.isInteger(sesionId) || sesionId <= 0) {
      return throwError(() => new Error('El identificador de sesión no es válido.'));
    }
    const permitidas = new Set(
      this.obtenerSesionesAbiertas(this.usuarioActual?.grupoId ?? 0).map((item) => item.id),
    );
    return of(permitidas.has(sesionId));
  }

  configuracionReportes(): Observable<ReporteConfiguracion> {
    return of({ minimoEncuestas: 5, umbralBajo: 7 });
  }

  resumenProfesor(): Observable<PromedioMateria[]> {
    return of([]);
  }

  resumenGeneral(): Observable<PromedioMateria[]> {
    return of([]);
  }

  detalleReporte(): Observable<DetalleReporte> {
    return of({
      encuestas: 0,
      promedioGeneral: 0,
      porPregunta: [],
      comentarios: [],
    });
  }

  comparativo(): Observable<ComparativoPunto[]> {
    return of([]);
  }

  comentariosReporte(): Observable<ComentarioAnonimo[]> {
    return of([]);
  }

  private obtenerSesionesAbiertas(grupoId: number): Sesion[] {
    if (grupoId <= 0) {
      return [];
    }
    const imparticionIds = new Set(
      this.db.imparticiones
        .filter((item) => item.activo && item.grupoId === grupoId)
        .map((item) => item.id),
    );
    return this.db.sesiones.filter(
      (item) => item.estado === 'ABIERTA' && imparticionIds.has(item.imparticionId),
    );
  }

  private crearSesionSincronica(input: SesionInput): Sesion {
    const imparticion = this.db.imparticiones.find((item) => item.id === input.imparticionId);
    if (!imparticion) {
      throw new Error('No se encontró la impartición seleccionada.');
    }
    this.validarCuestionario(input.cuestionarioId);
    this.validarRango(input.inicio, input.fin);
    const solape = this.db.sesiones.some(
      (item) =>
        item.imparticionId === input.imparticionId && item.estado === 'ABIERTA',
    );
    if (solape) {
      throw new Error('Ya hay una sesión abierta para esa impartición.');
    }
    const id = this.db.siguienteId();
    const sesion: Sesion = {
      id,
      imparticionId: input.imparticionId,
      cuestionarioId: input.cuestionarioId,
      codigoAcceso: `S-${id}`,
      inicio: input.inicio,
      fin: input.fin,
      estado: 'PROGRAMADA',
      creadaPor: this.usuarioActual?.nombre ?? 'Sistema',
      creadaEn: new Date().toISOString(),
      participantes: 0,
      totalAlumnos: this.db.inscripciones.filter((item) => item.grupoId === imparticion.grupoId)
        .length,
    };
    this.db.sesiones.push(sesion);
    const cuestionario = this.db.cuestionarios.find((item) => item.id === input.cuestionarioId);
    if (cuestionario) {
      cuestionario.usadoEnSesion = true;
    }
    this.registrarBitacora(id, 'CREACIÓN');
    return sesion;
  }

  private registrarBitacora(sesionId: number, accion: string, usuario?: string): void {
    this.db.bitacora.push({
      id: this.db.siguienteId(),
      sesionId,
      accion,
      fecha: new Date().toISOString(),
      usuario: usuario ?? this.usuarioActual?.nombre ?? 'Sistema',
    });
  }

  private validarCuestionario(id: number): void {
    if (!this.db.cuestionarios.some((item) => item.id === id)) {
      throw new Error('No se encontró el cuestionario seleccionado.');
    }
  }

  private validarRango(inicio: string, fin: string): void {
    if (!inicio || !fin || new Date(inicio).getTime() >= new Date(fin).getTime()) {
      throw new Error('La hora de fin debe ser posterior a la hora de inicio.');
    }
  }

  private hashTexto(valor: string): string {
    let hash = 2166136261;
    for (let indice = 0; indice < valor.length; indice += 1) {
      hash ^= valor.charCodeAt(indice);
      hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0).toString(16);
  }

  private crearCuentaSincronica(input: CuentaNueva): Cuenta {
    if (!CLAVE_PATRON.test(input.clave)) {
      throw new Error('La clave debe tener entre 3 y 30 caracteres.');
    }
    if (input.contrasenaInicial.length < CONTRASENA_MINIMA) {
      throw new Error('La contraseña inicial debe tener al menos 8 caracteres.');
    }
    if (this.db.cuentas.some((item) => item.clave === input.clave)) {
      throw new Error('Ya existe una cuenta con esa clave.');
    }
    const cuenta: Cuenta = {
      id: this.db.siguienteId(),
      clave: input.clave,
      rol: input.rol,
      personaId: input.personaId,
      activa: true,
    };
    this.db.cuentas.push(cuenta);
    if (input.rol === 'ALUMNO' || input.rol === 'PROFESOR') {
      const persona =
        input.rol === 'ALUMNO'
          ? this.db.alumnos.find((item) => item.id === input.personaId)
          : this.db.profesores.find((item) => item.id === input.personaId);
      if (persona) {
        persona.cuentaId = cuenta.id;
      }
    }
    return cuenta;
  }

  private guardarAlumnoSincronico(
    input: Omit<Alumno, 'id' | 'cuentaId'>,
  ): Alumno {
    const alumno: Alumno = { ...input, id: this.db.siguienteId() };
    this.db.alumnos.push(alumno);
    return alumno;
  }

  private nombrePorRol(rol: UsuarioAutenticado['rol']): string {
    const nombres: Record<UsuarioAutenticado['rol'], string> = {
      ADMIN: 'Administrador',
      ALUMNO: 'Alumno',
      PROFESOR: 'Profesor',
    };
    return nombres[rol];
  }

  private nombreProfesor(id: number): string {
    const profesor = this.db.profesores.find((item) => item.id === id);
    return profesor ? `${profesor.nombre} ${profesor.apellidos}`.trim() : '';
  }

  private nombreMateria(id: number): string {
    return this.db.materias.find((item) => item.id === id)?.nombre ?? '';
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

  private upsert<T extends { id: number }>(lista: T[], item: T): void {
    const indice = lista.findIndex((existente) => existente.id === item.id);
    if (indice >= 0) {
      lista[indice] = item;
    } else {
      lista.push(item);
    }
  }

  private validarDatosCuestionario(
    input: CuestionarioInput,
    preguntas?: PreguntaInput[],
  ): string | null {
    if (!input.nombre.trim()) {
      return 'El nombre del cuestionario es obligatorio.';
    }
    if (!Number.isInteger(input.version) || input.version < 1) {
      return 'La versión debe ser un entero mayor o igual a 1.';
    }
    if (!preguntas) {
      return null;
    }
    const textos: string[] = [];
    for (const [indice, pregunta] of preguntas.entries()) {
      const texto = pregunta.texto.trim();
      if (!texto) {
        return 'El texto de la pregunta es obligatorio.';
      }
      if (texto.length > 300) {
        return 'El texto de la pregunta no puede superar 300 caracteres.';
      }
      if (!Number.isInteger(pregunta.orden) || pregunta.orden !== indice + 1) {
        return 'El orden de las preguntas debe ser consecutivo desde 1.';
      }
      textos.push(texto.toLocaleLowerCase('es'));
    }
    if (new Set(textos).size !== textos.length) {
      return 'No se permiten preguntas repetidas.';
    }
    return null;
  }

  private validarClaveUnica<T extends { id: number; clave: string }>(
    lista: T[],
    clave: string,
    id: number,
    etiqueta: string,
  ): void {
    if (lista.some((item) => item.clave === clave && item.id !== id)) {
      throw new Error(`Ya existe un ${etiqueta} con esa clave.`);
    }
  }
}

export const MOCK_API_PROVIDERS = [
  MockApisService,
  { provide: AUTH_API, useExisting: MockApisService },
  { provide: CATALOGOS_API, useExisting: MockApisService },
  { provide: CUESTIONARIOS_API, useExisting: MockApisService },
  { provide: SESIONES_API, useExisting: MockApisService },
  { provide: ENCUESTA_API, useExisting: MockApisService },
  { provide: REPORTES_API, useExisting: MockApisService },
  { provide: BORRADOR_API, useClass: LocalStorageBorradorApi },
];
