# Contrato: catálogos

Base: `/api/catalogos`. Todas las peticiones y respuestas usan JSON. Todos los identificadores son `number`. Los roles son `ALUMNO`, `PROFESOR` y `ADMIN`.

## Convenciones

### Parámetros de consulta

Todos los listados aceptan:

| Parámetro | Tipo | Descripción |
| --- | --- | --- |
| `page` | number | Página 1-based. |
| `pageSize` | number | Registros por página. |
| `busqueda` | string | Texto libre sobre clave, nombre, apellidos o rol según el recurso. |
| `orden` | string | Campo de ordenamiento válido del recurso. |
| `direccion` | `asc` \| `desc` | Dirección del ordenamiento. |

### Respuesta paginada

```json
{
  "items": [],
  "total": 0,
  "page": 1,
  "pageSize": 10
}
```

### Baja lógica

`DELETE` nunca elimina físicamente el registro: marca `activo: false` (o `activa: false` en cuentas). Puede haber sesiones asociadas; el front avisa antes de confirmar. El historial de sesiones y encuestas se conserva.

### Privacidad

Las contraseñas solo se envían en el cuerpo de creación de cuenta o importación CSV, por TLS. Nunca se devuelven en respuestas, se registran en logs ni se muestran en la interfaz después de guardarlas. El backend almacena solo un hash.

## Profesores

### GET `/api/catalogos/profesores`

Response 200:

```json
{
  "items": [
    {
      "id": 1,
      "nombre": "string",
      "apellidos": "string",
      "clave": "string",
      "activo": true,
      "cuentaId": 1
    }
  ],
  "total": 1,
  "page": 1,
  "pageSize": 10
}
```

`cuentaId` se omite cuando el profesor no tiene cuenta: el front muestra «Sin acceso» y ofrece «Crear acceso».

### POST `/api/catalogos/profesores`

Request:

```json
{
  "nombre": "string",
  "apellidos": "string",
  "clave": "string",
  "activo": true
}
```

Response 201: el objeto `Profesor` con `id` asignado. Errores: 400validación, 409 si la clave ya existe.

### PUT `/api/catalogos/profesores/{id}`

Request: el mismo cuerpo que `POST`, con `id` opcional en el cuerpo solo si coincide con la ruta. Response 200: `Profesor` actualizado. Errores: 400, 404, 409.

### DELETE `/api/catalogos/profesores/{id}`

Request: vacío. Response 204.

## Materias

### GET `/api/catalogos/materias`

Response 200: `Page<Materia>` con objetos:

```json
{ "id": 1, "nombre": "string", "clave": "string", "activo": true }
```

### POST `/api/catalogos/materias`

Request:

```json
{ "nombre": "string", "clave": "string", "activo": true }
```

Response 201: `Materia`. Errores: 400, 409.

### PUT `/api/catalogos/materias/{id}`

Request: cuerpo de `Materia` sin `id`. Response 200: `Materia`. Errores: 400, 404, 409.

### DELETE `/api/catalogos/materias/{id}`

Request: vacío. Response 204.

## Grupos

### GET `/api/catalogos/grupos`

Response 200: `Page<Grupo>` con objetos:

```json
{ "id": 1, "clave": "string", "nombre": "string", "activo": true }
```

### POST `/api/catalogos/grupos`

Request:

```json
{ "clave": "string", "nombre": "string", "activo": true }
```

Response 201: `Grupo`. Errores: 400, 409 si la clave de grupo ya existe.

### PUT `/api/catalogos/grupos/{id}`

Request: cuerpo de `Grupo` sin `id`. Response 200: `Grupo`. Errores: 400, 404, 409.

### DELETE `/api/catalogos/grupos/{id}`

Request: vacío. Response 204.

### GET `/api/catalogos/grupos/{id}/detalle`

Request: vacío. Response 200:

```json
{
  "grupo": {
    "id": 1,
    "clave": "string",
    "nombre": "string",
    "activo": true
  },
  "profesores": [
    {
      "profesorId": 1,
      "profesorNombre": "string",
      "materiaId": 1,
      "materiaNombre": "string"
    }
  ],
  "alumnos": [
    {
      "id": 1,
      "clave": "string",
      "nombre": "string",
      "apellidos": "string",
      "activo": true,
      "cuentaId": 1
    }
  ]
}
```

`profesores` contiene cada impartición activa con su profesor y su materia. Errores: 404.

## Alumnos

### GET `/api/catalogos/alumnos`

Response 200: `Page<Alumno>` con objetos:

```json
{
  "id": 1,
  "clave": "string",
  "nombre": "string",
  "apellidos": "string",
  "activo": true,
  "cuentaId": 1
}
```

`cuentaId` se omite cuando el alumno no tiene cuenta: el front muestra «Sin acceso» y ofrece «Crear acceso».

### POST `/api/catalogos/alumnos`

Request:

```json
{
  "clave": "string",
  "nombre": "string",
  "apellidos": "string",
  "activo": true
}
```

Response 201: `Alumno`. Errores: 400, 409 si la clave ya existe.

### PUT `/api/catalogos/alumnos/{id}`

Request: cuerpo de `Alumno` sin `id`. Response 200: `Alumno`. Errores: 400, 404, 409.

### DELETE `/api/catalogos/alumnos/{id}`

Request: vacío. Response 204.

### POST `/api/catalogos/alumnos/importar`

El CSV debe tener exactamente la cabecera `clave,nombre,apellidos,contrasenaInicial`. El front lo convierte en filas y muestra una vista previa antes de enviarlo; la contraseña se enmascara en la vista previa.

Request:

```json
{
  "alumnos": [
    {
      "clave": "string",
      "nombre": "string",
      "apellidos": "string",
      "contrasenaInicial": "********"
    }
  ]
}
```

Response 200, un resultado por fila (la fila 2 es la primera de datos):

```json
[
  { "fila": 2, "valido": true, "errores": [] },
  { "fila": 3, "valido": false, "errores": ["La clave es obligatoria."] }
]
```

Cada fila válida crea el alumno y su cuenta con rol `ALUMNO`. `fila` es `number`. La respuesta nunca incluye contraseñas. Errores: 400 si el cuerpo no es una lista, 409 si la operación no puede completarse.

## Cuentas de acceso

### GET `/api/catalogos/cuentas`

Response 200: `Page<Cuenta>` con objetos:

```json
{
  "id": 1,
  "clave": "string",
  "rol": "ALUMNO | PROFESOR | ADMIN",
  "personaId": 1,
  "activa": true
}
```

### POST `/api/catalogos/cuentas`

Crea la cuenta de un alumno, un profesor ya registrado o un administrador.

Request:

```json
{
  "clave": "string",
  "contrasenaInicial": "********",
  "rol": "PROFESOR",
  "personaId": 1
}
```

Para `rol: "ADMIN"`, `personaId` es `0` porque no existe persona en los catálogos académicos. Para `ALUMNO` y `PROFESOR`, `personaId` es el `id` del alumno o profesor y se vincula `cuentaId` en ese catálogo.

Response 201: el objeto `Cuenta` descrito arriba, sin contraseña. Errores: 400 si la clave o la contraseña no cumplen las reglas, 404 si la persona no existe, 409 si la clave de usuario ya existe.

### POST `/api/catalogos/cuentas/{id}/restablecer-contrasena`

Request: vacío. Response 204. El backend genera una contraseña temporal, almacena su hash y la entrega fuera de banda; la respuesta no contiene la contraseña.

### POST `/api/catalogos/cuentas/{id}/desactivar`

Request: vacío. Response 204. Marca `activa: false`. Errores: 404.

## Inscripción alumno–grupo

### GET `/api/catalogos/grupos/{grupoId}/inscripciones`

Request: vacío. Response 200 con la lista de ids de alumno inscritos:

```json
[1, 2]
```

### POST `/api/catalogos/grupos/{grupoId}/inscripciones`

Request:

```json
{ "alumnoIds": [1, 2] }
```

Response 204. Las inscripciones repetidas se ignoran. Errores: 400 si la lista está vacía, 404 si el grupo o algún alumno no existe.

### POST `/api/catalogos/grupos/{grupoId}/inscripciones/baja`

Request:

```json
{ "alumnoIds": [1] }
```

Response 204. Da de baja la inscripción, no al alumno. Errores: 400, 404.

## Imparticiones

### GET `/api/catalogos/imparticiones`

Response 200: `Page<ImparticionDetalle>` con objetos:

```json
{
  "id": 1,
  "grupoId": 1,
  "profesorId": 1,
  "materiaId": 1,
  "activo": true,
  "grupo": "string",
  "profesor": "string",
  "materia": "string"
}
```

### POST `/api/catalogos/imparticiones`

Un único formulario captura grupo, profesor y materia.

Request:

```json
{
  "grupoId": 1,
  "profesorId": 1,
  "materiaId": 1,
  "activo": true
}
```

Response 201: la `Imparticion` con `id` asignado. Error 409 para duplicados:

```json
{ "message": "Ya existe una impartición con ese grupo, profesor y materia." }
```

El front bloquea el guardado y muestra el mensaje devuelto por el API.

### DELETE `/api/catalogos/imparticiones/{id}`

Request: vacío. Response 204. Baja lógica.

## Errores

Todas las respuestas de error usan:

```json
{ "message": "Mensaje en español" }
```

| Código | Uso |
| --- | --- |
| 400 | Validación de campos o formato de CSV. |
| 401 / 403 | Sesión ausente o rol distinto de `ADMIN`. |
| 404 | Recurso no encontrado. |
| 409 | Duplicado o conflicto de integridad. |

El front muestra `message` tal cual cuando está disponible; si no, usa un mensaje genérico en español.
