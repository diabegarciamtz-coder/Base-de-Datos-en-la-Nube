# Contrato: encuesta del alumno

Base: `/api/encuestas`. Todas las respuestas usan JSON y los identificadores son `number`.
Todas las rutas requieren `Authorization: Bearer <token>` y el rol `ALUMNO`. El backend obtiene
el grupo y la identidad de la cuenta autenticada; el cliente nunca envía la identidad del alumno.
El borrador es local (`localStorage`) y no forma parte de este contrato HTTP.

## GET `/api/encuestas/formulario`

Request: sin cuerpo. Devuelve el formulario completo de una sola pantalla: grupo, sesiones abiertas
(una por profesor y materia) y preguntas activas.

Response 200:

```json
{
  "grupoClave": "GSI0252",
  "sesiones": [
    {
      "sesionId": 101,
      "profesorId": 12,
      "profesorNombre": "Ana Torres",
      "materiaId": 8,
      "materiaNombre": "Bases de Datos"
    }
  ],
  "preguntas": [
    { "id": 1, "codigo": "P1", "texto": "El profesor explica con claridad", "orden": 1 }
  ]
}
```

`grupoClave` puede ser cadena vacía. Si no hay sesiones abiertas, `sesiones` y `preguntas` llegan
vacías. Errores: 401 si no hay sesión, 403 si el rol no es `ALUMNO`. La respuesta no incluye
promedios, respuestas individuales, comentarios de otras personas ni datos del alumno.

## GET `/api/encuestas/sesiones/{sesionId}/abierta`

Request: `sesionId` en la ruta, sin cuerpo. Se usa al cargar, de forma periódica y antes de enviar
para detectar cierres durante el llenado.

Response 200 (JSON booleano):

```json
true
```

Errores: 400 si `sesionId` no es un entero positivo, 401/403 por autenticación o rol, 404 si la
sesión no existe o no pertenece al grupo del alumno. Una sesión cerrada devuelve `false`, nunca 404.

## POST `/api/encuestas/envio`

Envío atómico de N encuestas: una por cada `sesionId` (sesión/profesor/materia). Se registran todas
o ninguna en una sola transacción. No se aceptan datos de identidad del alumno.

Request:

```json
{
  "idempotenciaClave": "7f2c9c5e-6b1d-4a3f-9d22-0c8b5a1e4f77",
  "calificaciones": [
    { "sesionId": 101, "preguntaId": 1, "valor": 9 },
    { "sesionId": 101, "preguntaId": 2, "valor": 8 },
    { "sesionId": 102, "preguntaId": 1, "valor": 10 },
    { "sesionId": 102, "preguntaId": 2, "valor": 9 }
  ],
  "comentarios": [
    { "sesionId": 101, "texto": "Comentario opcional" }
  ]
}
```

Reglas del request:

- `idempotenciaClave`: UUID de un solo uso generado por el cliente. Un reenvío con la misma clave y
  el mismo cuerpo no duplica las encuestas; con la misma clave y cuerpo distinto se rechaza.
- `calificaciones`: entero `valor` entre 1 y 10; debe existir una calificación por cada par
  `sesionId`/`preguntaId` del formulario. Ids duplicados se rechazan.
- `comentarios`: opcional, máximo 500 caracteres, texto plano; como máximo uno por `sesionId`.
- Los `sesionId` deben estar abiertos y pertenecer al grupo del alumno autenticado.

Response 201:

```json
{ "encuestasRegistradas": 2 }
```

La respuesta pública solo contiene el número de encuestas registradas. No incluye calificaciones
individuales, comentarios, nombres, claves ni identificadores del alumno, ni promedios ni
resultados.

Errores: 400 si faltan calificaciones, el rango es inválido o el cuerpo excede 500 caracteres por
comentario; 401/403 por autenticación o rol; 404 si alguna sesión no existe o no pertenece al grupo;
409 si la sesión está cerrada o la clave de idempotencia ya fue usada con otro cuerpo.

## Reglas de privacidad y seguridad

- El servicio persiste las calificaciones y comentarios sin vincularlos a la cuenta del alumno; la
  pertenencia al grupo se valida en el servidor a partir del token.
- Las respuestas públicas de todos los endpoints de encuesta se limitan a los formatos anteriores.
  Los reportes con promedios y comentarios son recursos distintos y no accesibles desde `/encuesta`.
- La clave de idempotencia se consume una sola vez y no se almacena en el borrador del navegador.
- Ningún endpoint acepta ni devuelve `alumnoId`, nombre, clave, correo ni fecha de envío del alumno.
- Los comandos y errores se registran sin datos personales ni calificaciones individuales.
