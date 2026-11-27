# Contrato: cuestionarios

Base: `/api/cuestionarios`. Todas las respuestas usan JSON y los identificadores son `number`.

## GET `/api/cuestionarios`

Lista paginada de cuestionarios.

Query string: `page`, `pageSize`, `busqueda`, `orden`, `direccion` (`asc` | `desc`), `estado` (`BORRADOR` | `ACTIVO` | `ARCHIVADO`).

Response 200:

```json
{
  "items": [
    {
      "id": 1,
      "nombre": "string",
      "version": 1,
      "estado": "BORRADOR",
      "usadoEnSesion": false,
      "preguntas": [
        { "id": 10, "codigo": "P1", "texto": "string", "orden": 1 }
      ]
    }
  ],
  "total": 1,
  "page": 1,
  "pageSize": 10
}
```

## GET `/api/cuestionarios/{id}`

Response 200 con un objeto `Cuestionario` como el de la lista. Response 404 si no existe.

## POST `/api/cuestionarios`

Crea la cabecera del cuestionario.

Request:

```json
{ "nombre": "string", "version": 1, "estado": "BORRADOR" }
```

`estado` es opcional; si se omite, el backend asigna `BORRADOR`.

Response 201 con el `Cuestionario` creado, `usadoEnSesion: false` y `preguntas: []`.

## PUT `/api/cuestionarios/{id}`

Guarda la cabecera y reemplaza todas las preguntas del cuestionario.

Request:

```json
{
  "nombre": "string",
  "version": 1,
  "estado": "ACTIVO",
  "preguntas": [
    { "texto": "string", "orden": 1 },
    { "texto": "string", "orden": 2 }
  ]
}
```

Response 200 con el `Cuestionario` actualizado. El backend asigna los `id` de las preguntas y genera `codigo` con el formato `P{orden}`.

Validaciones del backend: `nombre` obligatorio; `version` entero mayor o igual a 1; `texto` obligatorio con máximo 300 caracteres después de recortar espacios; no se permiten textos repetidos en el mismo cuestionario (comparación sin distinción de mayúsculas); `orden` empieza en 1 y es consecutivo. Errores de validación: 400.

## POST `/api/cuestionarios/{id}/duplicar`

Crea una copia como nueva versión.

Request: vacío.

Response 201 con el nuevo `Cuestionario`: `version` igual a la original más uno, `estado` `BORRADOR`, `usadoEnSesion` `false`, nuevas preguntas con nuevos `id` y el mismo texto y orden.

## PATCH `/api/cuestionarios/{id}/estado`

Cambia el estado del cuestionario.

Request:

```json
{ "estado": "ARCHIVADO" }
```

Response 200 con el `Cuestionario` actualizado.

## Integridad histórica

El backend debe rechazar con 409 cualquier modificación de un cuestionario cuyo `usadoEnSesion` sea `true`, incluidos `PUT /api/cuestionarios/{id}` y `PATCH /api/cuestionarios/{id}/estado`. El mensaje debe indicar que solo se permite duplicarlo para crear una nueva versión. `POST /api/cuestionarios/{id}/duplicar` sí debe estar permitido sobre cuestionarios en uso.
