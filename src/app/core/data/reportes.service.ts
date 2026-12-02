import { inject, Injectable } from '@angular/core';
import {
  ComentarioEtiquetado,
  FiltroReporte,
  OpcionProfesor,
  ReporteAlumno,
  ReporteImparticion,
  ReportePregunta,
  ReporteProfesor,
  SeccionReporte,
} from '../models/domain.models';
import { mensajeError, SupabaseService } from '../services/supabase.service';

export interface OpcionSesionReporte {
  id_sesion: number;
  id_grupo: number;
  grupo: string;
  materia: string;
  fecha: string;
}

@Injectable({ providedIn: 'root' })
export class ReportesService {
  private readonly supabase = inject(SupabaseService);
  private readonly cliente = this.supabase.client;

  async profesores(): Promise<OpcionProfesor[]> {
    const { data, error } = await this.cliente
      .from('v_reporte_imparticion')
      .select('id_profesor, profesor')
      .order('profesor');
    if (error) {
      throw new Error(mensajeError(error));
    }
    const mapa = new Map<number, string>();
    for (const fila of (data ?? []) as { id_profesor: number; profesor: string }[]) {
      mapa.set(fila.id_profesor, fila.profesor);
    }
    return [...mapa.entries()].map(([id_profesor, profesor]) => ({ id_profesor, profesor }));
  }

  async sesiones(idProfesor: number): Promise<OpcionSesionReporte[]> {
    const { data, error } = await this.cliente
      .from('v_reporte_imparticion')
      .select('id_sesion, id_grupo, grupo, materia, fecha')
      .eq('id_profesor', idProfesor)
      .order('inicio', { ascending: false });
    if (error) {
      throw new Error(mensajeError(error));
    }
    const mapa = new Map<number, OpcionSesionReporte>();
    for (const fila of (data ?? []) as OpcionSesionReporte[]) {
      mapa.set(fila.id_sesion, fila);
    }
    return [...mapa.values()];
  }

  async generar(filtro: FiltroReporte): Promise<ReporteProfesor> {
    let consulta = this.cliente
      .from('v_reporte_imparticion')
      .select('*')
      .eq('id_profesor', filtro.idProfesor)
      .order('inicio', { ascending: false });

    if (filtro.idGrupo) {
      consulta = consulta.eq('id_grupo', filtro.idGrupo);
    }
    if (filtro.idSesion) {
      consulta = consulta.eq('id_sesion', filtro.idSesion);
    }

    const { data: datosSecciones, error: errorSecciones } = await consulta;
    if (errorSecciones) {
      throw new Error(mensajeError(errorSecciones));
    }

    const seccionesBase = (datosSecciones ?? []) as ReporteImparticion[];
    if (seccionesBase.length === 0) {
      return {
        id_profesor: filtro.idProfesor,
        profesor: '',
        secciones: [],
        totalEncuestas: 0,
        promedioGeneral: null,
      };
    }

    const idsSesion = [...new Set(seccionesBase.map((seccion) => seccion.id_sesion))];

    const [alumnosRes, preguntasRes, comentariosRes] = await Promise.all([
      this.cliente
        .from('v_reporte_alumno')
        .select('*')
        .in('id_sesion', idsSesion)
        .eq('id_profesor', filtro.idProfesor)
        .order('id_participacion'),
      this.cliente
        .from('v_reporte_pregunta')
        .select('*')
        .in('id_sesion', idsSesion)
        .order('numero'),
      this.cliente
        .from('v_comentario_etiquetado')
        .select('*')
        .in('id_sesion', idsSesion)
        .eq('id_profesor', filtro.idProfesor)
        .order('id_comentario'),
    ]);

    if (alumnosRes.error) {
      throw new Error(mensajeError(alumnosRes.error));
    }
    if (preguntasRes.error) {
      throw new Error(mensajeError(preguntasRes.error));
    }
    if (comentariosRes.error) {
      throw new Error(mensajeError(comentariosRes.error));
    }

    const alumnos = ((alumnosRes.data ?? []) as ReporteAlumno[]).map((fila) => ({
      ...fila,
      puntajes: Object.fromEntries(
        Object.entries(fila.puntajes ?? {}).map(([clave, valor]) => [clave, Number(valor)]),
      ),
      promedio: Number(fila.promedio),
    }));

    const preguntas = (preguntasRes.data ?? []) as ReportePregunta[];
    const comentarios = (comentariosRes.data ?? []) as ComentarioEtiquetado[];

    const secciones: SeccionReporte[] = seccionesBase.map((sesion) => ({
      sesion: { ...sesion, promedio_general: this.numero(sesion.promedio_general) },
      alumnos: alumnos.filter(
        (fila) =>
          fila.id_sesion === sesion.id_sesion && fila.id_imparticion === sesion.id_imparticion,
      ),
      preguntas: preguntas.filter(
        (fila) =>
          fila.id_sesion === sesion.id_sesion && fila.id_imparticion === sesion.id_imparticion,
      ),
      comentarios: comentarios.filter(
        (fila) =>
          fila.id_sesion === sesion.id_sesion && fila.id_imparticion === sesion.id_imparticion,
      ),
    }));

    const totalEncuestas = new Set(
      secciones.flatMap((seccion) => seccion.alumnos.map((alumno) => alumno.id_participacion)),
    ).size;

    let sumaPonderada = 0;
    let totalRespuestas = 0;
    for (const seccion of secciones) {
      for (const pregunta of seccion.preguntas) {
        sumaPonderada += Number(pregunta.promedio) * Number(pregunta.respuestas);
        totalRespuestas += Number(pregunta.respuestas);
      }
    }

    return {
      id_profesor: filtro.idProfesor,
      profesor: seccionesBase[0].profesor,
      secciones,
      totalEncuestas,
      promedioGeneral: totalRespuestas > 0 ? this.numero(sumaPonderada / totalRespuestas) : null,
    };
  }

  private numero(valor: number | string | null | undefined): number | null {
    if (valor === null || valor === undefined || valor === '') {
      return null;
    }
    const numero = Number(valor);
    return Number.isFinite(numero) ? numero : null;
  }
}
