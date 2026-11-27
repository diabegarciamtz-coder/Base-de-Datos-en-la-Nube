import { ComentarioAnonimo } from '../../core/models/domain.models';

export function mezclarComentarios(comentarios: readonly ComentarioAnonimo[]): ComentarioAnonimo[] {
  const resultado = [...comentarios];
  for (let indice = resultado.length - 1; indice > 0; indice -= 1) {
    const otro = Math.floor(Math.random() * (indice + 1));
    [resultado[indice], resultado[otro]] = [resultado[otro], resultado[indice]];
  }
  return resultado;
}
