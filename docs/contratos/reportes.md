# Contrato: reportes

Base: `/api/reportes`. Todas las respuestas usan JSON. Los identificadores son `number`.

Los promedios son calculados por el backend (vistas SQL agregadas). El front solo los muestra con un
decimal y nunca recalcula ni envía calificaciones individuales. Los datos son agregados y anónimos:
no existe ningún endpoint, tabla ni exportación con folios, puntajes por alumno, hora de envío, orden
de captura ni relación alumno-respuesta.

## Reglas comunes

- Autenticación requerida: `Authorization: Bearer <token>` en todas las peticiones.
- Roles: `PROFESOR` y `ADMIN` pueden consultar reportes. `ALUMNO` recibe `403`.
- Las respuestas vacías (`[]`) son válidas; el API no siembra datos de prueba.
- `ComentarioAnonimo` es exactamente `{ "texto": string }`: sin autor, sin fecha y sin identificador.
  El backend devuelve los comentarios en orden aleatorio en cada respuesta.
- Las sesiones con `encuestas < minimoEncuestas` no publican promedio ni comentarios. El front muestra
  el mensaje exacto: `Aún no hay suficientes respuestas para mostrar resultados`.
- El alcance de los datos lo determina el backend a partir de la cuenta autenticada.

## Modelos

```json
ReporteConfiguracion = {
  "minimoEncuestas": 5,
  "umbralBajo": 7
}

PromedioMateria = {
  "sesionId": 1,
  "profesor": "string",
  "materia": "string",
  "grupo": "string",
  "fechaSesion": "2026-01-15",
  "encuestas": 0,
  "promedio": 0
}

PromedioPregunta = { "codigo": "P1", "promedio": 0 }

DetalleReporte = {
  "encuestas": 0,
  "promedioGeneral": 0,
  "porPregunta": [],
  "comentarios": []
}

ComparativoPunto = { "etiqueta": "string", "promedio": 0 }

ReporteFiltros = {
  "periodo": "2026",
  "grupoId": 0,
  "profesorId": 0,
  "materiaId": 0
}
```

Los campos de `ReporteFiltros` son opcionales. `periodo` se expresa como año (`AAAA`) y se compara
con el inicio de `fechaSesion`. `grupoId`, `profesorId` y `materiaId` son numéricos. `umbralBajo` se
usa para resaltar preguntas con promedio inferior; `minimoEncuestas` controla la privacidad.

## GET `/api/reportes/configuracion`

Request: sin parámetros. Response 200:

```json
{ "minimoEncuestas": 5, "umbralBajo": 7 }
```

Si no hay configuración persistida, el backend aplica esos valores por defecto.

## GET `/api/reportes/resumen-profesor`

Request: sin parámetros y sin `profesorId` en query, body ni headers personalizados. El backend obtiene
el profesor de la sesión autenticada (RNF-R02). Response 200:

```json
[
  {
    "sesionId": 1,
    "profesor": "string",
    "materia": "string",
    "grupo": "string",
    "fechaSesion": "2026-01-15",
    "encuestas": 0,
    "promedio": 0
  }
]
```

Errores: `401` sin token, `403` si el rol no es `PROFESOR`. El front no envía el identificador del
profesor en ninguna vista de profesor.

## GET `/api/reportes/resumen-general`

Solo `ADMIN`. Query opcional: `periodo`, `grupoId`, `profesorId`, `materiaId`. Request de ejemplo:

```text
GET /api/reportes/resumen-general?periodo=2026&grupoId=3&profesorId=7&materiaId=2
```

Response 200: lista de `PromedioMateria`. Sin filtros devuelve todas las filas agregadas disponibles.

```json
[]
```

Errores: `401` sin token, `403` si el rol no es `ADMIN`, `400` si algún identificador no es numérico.

## GET `/api/reportes/detalle/{sesionId}`

`sesionId` es `number`. Request: sin body. Response 200:

```json
{
  "encuestas": 0,
  "promedioGeneral": 0,
  "porPregunta": [],
  "comentarios": []
}
```

`porPregunta` contiene `PromedioPregunta` con códigos `P1` a `P12` y promedios agregados. No incluye
calificaciones individuales. Si `encuestas < minimoEncuestas`, el backend omite `porPregunta` y
`comentarios` (listas vacías). Errores: `404` si la sesión no existe, `403` si el rol no tiene acceso.

## GET `/api/reportes/comentarios/{sesionId}`

`sesionId` es `number`. Request: sin body. Response 200:

```json
[]
```

Cada elemento es `{ "texto": "string" }`, sin autor, fecha, identificador ni vínculo con una
calificación. El orden es aleatorio en cada carga. Errores: `404` si la sesión no existe, `403` si el
rol no tiene acceso, `200` con `[]` cuando no hay encuestas suficientes.

## GET `/api/reportes/comparativo`

Query opcional: los mismos campos de `ReporteFiltros`. Request de ejemplo:

```text
GET /api/reportes/comparativo?periodo=2026&profesorId=7
```

Response 200: lista de `ComparativoPunto` con únicamente promedios generales entre sesiones o
periodos. No incluye promedios por pregunta ni comentarios.

```json
[]
```

## Exportación

El PDF se genera desde la vista impresa (CSS A4) y el CSV se construye en el front únicamente con los
DTOs anteriores. El CSV contiene solo: promedios generales, promedios por pregunta, comentarios
anónimos y comparativo de promedios generales. No se exportan folios, fechas de comentario,
calificaciones individuales ni datos que permitan reidentificar a un alumno.

## Reglas estrictas de privacidad

1. Ningún endpoint expone calificaciones individuales ni folios de encuesta.
2. La vista `PROFESOR` no envía `profesorId`; el alcance lo resuelve el backend por token.
3. Los comentarios se entregan solo como `{ "texto": string }`, sin autor, fecha ni identificador.
4. Los promedios los calcula el backend; el front no recalcula ni infiere valores.
5. Se aplica `minimoEncuestas` antes de publicar promedios o comentarios.
6. No se expone hora de envío, orden de captura ni relación alumno-respuesta.
7. La gráfica de barras ofrece tabla alternativa y no depende solo del color.
