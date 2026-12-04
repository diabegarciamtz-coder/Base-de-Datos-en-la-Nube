# Contrato: cuestionarios

Solo el administrador con sesión iniciada. Un cuestionario es la versión del instrumento; sus
preguntas se numeran automáticamente y se responden con enteros de 1 a 10.

## Tablas

### `cuestionario`

| Campo | Tipo | Notas |
| --- | --- | --- |
| `id_cuestionario` | integer | Identidad. |
| `nombre` | text | Único por versión. |
| `version` | integer | Entero positivo. |
| `estado` | text | `borrador`, `activo` o `archivado`. |
| `creado_en` | timestamptz | Auditoría. |

### `pregunta`

| Campo | Tipo | Notas |
| --- | --- | --- |
| `id_pregunta` | integer | Identidad. |
| `id_cuestionario` | integer | FK con `on delete cascade`. |
| `numero` | integer | Único dentro del cuestionario. |
| `texto` | text | Texto de la pregunta. |

Restricción: `unique (id_cuestionario, numero)`.

## Reglas

- Al crear una sesión solo se ofrece el cuestionario **activo**. Puede haber más de uno
  activo, pero la interfaz toma el de mayor versión.
- El cuestionario oficial tiene **12 preguntas**; el formulario del alumno repite esas 12
  preguntas por cada profesor del grupo.
- Las preguntas de un cuestionario con respuestas registradas no se pueden reemplazar:
  la FK de `respuesta.id_pregunta` lo impide. En ese caso se duplica el cuestionario como
  nueva versión.

## Operaciones del front (`CuestionariosService`)

| Método | API |
| --- | --- |
| `listar(estado?)` | `cuestionario` con `preguntas:pregunta(...)` ordenadas por número |
| `obtener(id)` | Igual, filtrado por `id_cuestionario` |
| `crear({ nombre, version, estado, preguntas })` | `insert` de cabecera + `insert` de preguntas |
| `actualizar(id, { nombre, version, estado, preguntas })` | `update` de cabecera, `delete` de preguntas e `insert` de las nuevas |
| `cambiarEstado(id, estado)` | `update { estado }` |
| `activo()` | Primer cuestionario `activo` por versión descendente |

Si el `insert` de preguntas falla durante la creación, el front elimina la cabecera para no
dejar un cuestionario vacío.

## Errores esperados

| Situación | Mensaje |
| --- | --- |
| Nombre repetido para la misma versión | «El registro ya existe.» |
| Editar preguntas con respuestas | «No se pueden modificar las preguntas: el cuestionario ya tiene respuestas registradas.» |

## Pantallas

- `/app/cuestionarios`: listado con estado, número de preguntas y acciones Activar/Archivar.
- `/app/cuestionarios/nuevo` y `/app/cuestionarios/:id/editar`: editor con alta, baja y
  reordenamiento de preguntas.
