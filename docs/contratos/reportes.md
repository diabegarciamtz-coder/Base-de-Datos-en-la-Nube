# Contrato: reportes por profesor

Solo el administrador con sesión iniciada. El resultado final es **un documento por profesor** con
todas sus materias y grupos: calificaciones por alumno, promociones por pregunta y comentarios.

## Vistas utilizadas

### `v_reporte_imparticion` — cabecera de cada sección

Una fila por sesión e impartición (profesor + materia + grupo) con evaluaciones enviadas.

```ts
{
  id_sesion: number;
  id_grupo: number;
  grupo: string;
  num_alumnos: number;
  id_cuestionario: number;
  id_imparticion: number;
  id_profesor: number;
  profesor: string;         // nombre + apellidos
  id_materia: number;
  materia: string;
  fecha: string;            // fecha local
  inicio: string;
  fin: string;
  encuestas: number;
  promedio_general: number | null;
}
```

Solo incluye sesiones que no estén `programada`.

### `v_reporte_alumno` — filas de la tabla

Una fila por participación enviada e impartición.

```ts
{
  id_sesion: number;
  id_grupo: number;
  id_imparticion: number;
  id_profesor: number;
  id_materia: number;
  id_participacion: number;
  codigo: string;           // GTI171_3
  puntajes: Record<string, number>;  // { "1": 9, "2": 10, … }
  promedio: number;
  comentario: string | null;
}
```

### `v_reporte_pregunta` — promedio por pregunta

```ts
{ id_sesion: number; id_grupo: number; id_imparticion: number; numero: number; promedio: number; respuestas: number }
```

La vista no expone `id_profesor`; el front filtra por las sesiones del profesor y cruza por
`id_imparticion`.

### `v_comentario_etiquetado`

```ts
{
  id_comentario: number;
  id_sesion: number;
  id_grupo: number;
  id_imparticion: number;
  id_profesor: number;
  id_materia: number;
  codigo: string;           // GTI171_3
  texto: string;
  texto_etiquetado: string; // "GTI171_3: texto"
}
```

## Servicio del front (`ReportesService`)

| Método | Implementación |
| --- | --- |
| `profesores()` | Profesores distintos de `v_reporte_imparticion`. |
| `sesiones(idProfesor)` | Sesiones/grupos/materias distintas del profesor (`id_sesion`, `id_grupo`, `grupo`, `materia`, `fecha`). |
| `generar({ idProfesor, idSesion? })` | Consulta las cuatro vistas, agrupa por sesión + impartición y calcula totales. |

`generar` devuelve:

```ts
interface ReporteProfesor {
  id_profesor: number;
  profesor: string;
  secciones: SeccionReporte[];
  totalEncuestas: number;
  promedioGeneral: number | null;
}

interface SeccionReporte {
  sesion: ReporteImparticion;
  alumnos: ReporteAlumno[];
  preguntas: ReportePregunta[];
  comentarios: ComentarioEtiquetado[];
}
```

El promedio general del documento se pondera por número de respuestas, no por promedio de
promedios.

## Documento

`/app/resultados` muestra:

1. Encabezado institucional, profesor y totales.
2. Por cada impartición: materia, grupo, fecha y encuestas.
3. Tabla de alumnos anónimos: `Código | P1 … P12 | Promedio`.
4. Fila final «Promedio por pregunta» y promedio general de la sección.
5. Comentarios con etiqueta `GTI171_3: texto`.

El botón **Imprimir / Guardar PDF** usa `window.print()`. La hoja de estilos oculta filtros y
navegación (`.no-print`), evita cortar secciones (`break-inside: avoid`) y no imprime la barra
lateral ni el encabezado de la aplicación.

## Reglas

- El alumno es anónimo: el reporte nunca muestra nombre ni matrícula, solo `grupo_numero`.
- No se muestran resultados al alumno ni a los profesores.
- Los filtros disponibles son profesor y sesión; «Todas las sesiones» genera el documento
  completo del profesor.
