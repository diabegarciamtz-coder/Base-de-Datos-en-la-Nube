import {
  ComentarioAnonimo,
  ComparativoPunto,
  PromedioMateria,
  PromedioPregunta,
} from '../../core/models/domain.models';

export interface DatosReporteCsv {
  promedios: PromedioMateria[];
  porPregunta: PromedioPregunta[];
  comentarios: ComentarioAnonimo[];
  comparativo: ComparativoPunto[];
}

function celda(valor: string | number): string {
  const texto = String(valor ?? '');
  const seguro = /^[=+\-@]/.test(texto) ? `'${texto}` : texto;
  return /[";\r\n]/.test(seguro) ? `"${seguro.replace(/"/g, '""')}"` : seguro;
}

function bloque(titulo: string, cabecera: string[], filas: (string | number)[][]): string[] {
  if (filas.length === 0) {
    return [];
  }
  return [titulo, cabecera.map(celda).join(';'), ...filas.map((fila) => fila.map(celda).join(';')), ''];
}

export function reporteACsv(datos: DatosReporteCsv): string {
  const lineas: string[] = [
    ...bloque(
      'Promedios generales',
      ['Profesor', 'Materia', 'Grupo', 'Encuestas', 'Promedio'],
      datos.promedios.map((fila) => [fila.profesor, fila.materia, fila.grupo, fila.encuestas, fila.promedio]),
    ),
    ...bloque(
      'Promedio por pregunta',
      ['Pregunta', 'Promedio'],
      datos.porPregunta.map((pregunta) => [pregunta.codigo, pregunta.promedio]),
    ),
    ...bloque(
      'Comentarios anónimos',
      ['Texto'],
      datos.comentarios.map((comentario) => [comentario.texto]),
    ),
    ...bloque(
      'Comparativo de promedios generales',
      ['Etiqueta', 'Promedio'],
      datos.comparativo.map((punto) => [punto.etiqueta, punto.promedio]),
    ),
  ];
  return `\uFEFF${lineas.join('\r\n')}`;
}

export function descargarCsv(contenido: string, nombre: string): void {
  const url = URL.createObjectURL(new Blob([contenido], { type: 'text/csv;charset=utf-8;' }));
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = nombre;
  enlace.click();
  URL.revokeObjectURL(url);
}
