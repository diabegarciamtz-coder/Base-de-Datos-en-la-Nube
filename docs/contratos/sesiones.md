# Contrato: sesiones

Base: `/api/sesiones`. Todas las respuestas usan JSON. Los ids son `number`. Las operaciones requieren
`Authorization: Bearer <token>` y el rol `ADMIN`; cualquier otro rol responde `403`.

La hora de referencia es la del servidor (`horaServidor()`). Los campos `inicio` y `fin` se envían como
`YYYY-MM-DDTHH:mm:ss` en hora local del servidor. `fecha` en el listado es `YYYY-MM-DD`.

## Modelos compartidos

`Sesion`:

```json
{
  "id": 1,
  "imparticionId": 10,
  "cuestionarioId": 20,
  "codigoAcceso": "S-1",
  "inicio": "2026-11-26T09:00:00",
  "fin": "2026-11-26T11:00:00",
  "estado": "PROGRAMADA | ABIERTA | CERRADA",
  "creadaPor": "string",
  "creadaEn": "2026-11-26T08:00:00.000Z",
  "abiertaEn": "2026-11-26T09:00:00.000Z",
  "cerradaEn": "2026-11-26T11:00:00.000Z",
  "cierreAutomatico": false,
  "participantes": 0,
  "totalAlumnos": 30
}
```

`BitacoraEntrada`:

```json
{
  "id": 1,
  "sesionId": 1,
  "accion": "CREACIÓN | APERTURA | CIERRE",
  "fecha": "2026-11-26T08:00:00.000Z",
  "usuario": "string"
}
```

`Page<Sesion>`:

```json
{
  "items": [],
  "total": 0,
  "page": 1,
  "pageSize": 20
}
```

## POST `/api/sesiones/crear` — `crearSesion(input)`

Request (`SesionInput`):

```json
{
  "imparticionId": 10,
  "cuestionarioId": 20,
  "inicio": "2026-11-26T09:00:00",
  "fin": "2026-11-26T11:00:00"
}
```

Response 200: el objeto `Sesion` creado, con `estado: "PROGRAMADA"`, `participantes: 0`, `totalAlumnos`
calculado a partir de las inscripciones del grupo y `codigoAcceso` generado por el servidor. Registra una
entrada de bitácora `CREACIÓN` con el usuario autenticado.

Errores: `400` si el periodo es inválido o el cuestionario no existe; `404` si la impartición no existe;
`409` si ya hay otra sesión abierta de la misma impartición:

```json
{ "message": "Ya hay una sesión abierta para esa impartición." }
```

El front debe mostrar el `message` devuelto por el API sin reemplazarlo por un texto genérico.

## POST `/api/sesiones/lote` — `crearSesionesLote(input)`

Request (`SesionLoteInput`):

```json
{
  "grupoId": 5,
  "cuestionarioId": 20,
  "inicio": "2026-11-26T09:00:00",
  "fin": "2026-11-26T11:00:00"
}
```

Response 200: arreglo de objetos `Sesion`, uno por impartición activa del grupo, todos con el mismo
cuestionario y horario. Cada sesión registra su entrada `CREACIÓN`.

Errores: `400` si el periodo es inválido; `404` si el grupo o el cuestionario no existen; `409` si alguna
impartición ya tiene una sesión abierta, con el mismo formato de mensaje que `crearSesion`.

## GET `/api/sesiones/listar` — `listarSesiones(filtros?)`

Query params opcionales: `grupoId`, `profesorId`, `materiaId` (`number`), `fecha` (`YYYY-MM-DD`),
`estado` (`PROGRAMADA | ABIERTA | CERRADA`), `page` (empezando en 1), `pageSize`.

Response 200: `Page<Sesion>`. Se aplican los filtros sobre la impartición asociada. `participantes` y
`totalAlumnos` son conteos; el endpoint no devuelve nombres ni respuestas de alumnos.

## GET `/api/sesiones/{id}` — `obtenerSesion(id)`

Response 200: objeto `Sesion`. Response `404`: `{ "message": "No se encontró la sesión." }`.

Los datos de grupo, profesor y materia se resuelven por separado desde el catálogo de imparticiones;
este endpoint no devuelve resultados de encuesta ni comentarios.

## GET `/api/sesiones/{id}/bitacora` — `bitacoraSesion(id)`

Response 200: arreglo de `BitacoraEntrada` ordenado por `fecha` ascendente. Incluye quién y cuándo se creó,
abrió y cerró la sesión. En el cierre automático el `usuario` es `"Sistema"`.

## POST `/api/sesiones/{id}/abrir` — `abrirSesion(id)`

Request: vacío. Response 200: `Sesion` con `estado: "ABIERTA"` y `abiertaEn`. Registra `APERTURA` en la
bitácora con el usuario autenticado.

Errores: `404` si no existe; `409` si otra sesión de la misma impartición está abierta:

```json
{ "message": "Ya hay otra sesión abierta para esta impartición." }
```

## POST `/api/sesiones/{id}/cerrar` — `cerrarSesion(id, automatico?)`

Request: parámetro opcional `automatico=true` cuando el cierre lo dispara el reloj del cliente.
Response 200: `Sesion` con `estado: "CERRADA"` y `cerradaEn`. Registra `CIERRE` en la bitácora con el
usuario autenticado, o `CIERRE AUTOMÁTICO` con usuario `"Sistema"` si `automatico=true`. Es idempotente:
cerrar una sesión ya cerrada devuelve la sesión sin añadir una segunda entrada de bitácora.

## GET `/api/sesiones/hora-servidor` — `horaServidor()`

Request: vacío. Response 200: cadena JSON con la hora ISO 8601 del servidor, por ejemplo:

```json
"2026-11-26T14:35:12.000Z"
```

El front calcula el desfase respecto al reloj local y usa esa hora para filtrar, mostrar la caducidad y
disparar el cierre automático cuando se alcanza `fin`.

## Cierre automático

Al llegar `fin`, la sesión abierta pasa a `CERRADA`, se establece `cerradaEn` y `cierreAutomatico: true`, y
se registra `CIERRE AUTOMÁTICO` con `usuario: "Sistema"`. En el mock, el front calcula el desfase con
`horaServidor()`, detecta el vencimiento e invoca `cerrarSesion(id, true)`; luego refleja el cambio y
recarga la bitácora. En la API real el backend debe cerrar la sesión de forma autónoma aunque el front no
esté abierto.

## Regla de privacidad

La API y la UI nunca exponen nombres de alumnos que contestaron ni respuestas individuales. Solo se
publican los conteos `participantes` y `totalAlumnos` (indicador «X de Y alumnos han contestado»). El
campo `usuario` de la bitácora corresponde exclusivamente a la cuenta que creó, abrió o cerró la sesión.
El módulo tampoco consulta resultados, calificaciones ni comentarios.
