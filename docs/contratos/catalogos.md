# Contrato: catálogos

Solo el administrador con sesión iniciada. El front consume la API (`/api/catalogos/...`); la API
aplica las validaciones y restricciones de la base de datos.

## Tablas

### `materia`

| Campo | Tipo | Notas |
| --- | --- | --- |
| `id_materia` | integer | Identidad. |
| `nombre` | text | Único. |
| `activo` | boolean | Solo las activas se ofrecen al asignar. |

### `profesor`

| Campo | Tipo | Notas |
| --- | --- | --- |
| `id_profesor` | integer | Identidad. |
| `nombre` | text | Nombres. |
| `apellidos` | text | Apellidos. |
| `activo` | boolean | Los inactivos no se asignan. |

### `grupo`

| Campo | Tipo | Notas |
| --- | --- | --- |
| `id_grupo` | integer | Identidad. |
| `clave` | text | Única, mayúsculas, la usan los alumnos (`GTI171`). |
| `num_alumnos` | integer | Total del grupo; única fuente para el denominador. |
| `activo` | boolean | Los inactivos no pueden entrar a la evaluación. |

### `imparticion`

| Campo | Tipo | Notas |
| --- | --- | --- |
| `id_imparticion` | integer | Identidad. |
| `id_grupo` | integer | FK a `grupo`. |
| `id_profesor` | integer | FK a `profesor`. |
| `id_materia` | integer | FK a `materia`. |
| `activo` | boolean | Solo las activas entran al formulario. |

Restricción: `unique (id_grupo, id_profesor, id_materia)`.

## Operaciones del front (`CatalogosService`)

| Método | API |
| --- | --- |
| `materias(incluirInactivas)` | `select * from materia order by nombre` |
| `guardarMateria({ id?, nombre, activo })` | `insert` o `update` |
| `cambiarActivoMateria(id, activo)` | `update { activo }` |
| `profesores(incluirInactivos)` | `select * from profesor` |
| `guardarProfesor({ id?, nombre, apellidos, activo })` | `insert` o `update` |
| `cambiarActivoProfesor(id, activo)` | `update { activo }` |
| `grupos(incluirInactivos)` | `select * from grupo` |
| `guardarGrupo({ id?, clave, num_alumnos, activo })` | `insert` o `update` (clave en mayúsculas) |
| `cambiarActivoGrupo(id, activo)` | `update { activo }` |
| `imparticiones()` | `imparticion` con `grupo`, `profesor` y `materia` embebidos |
| `crearImparticion({ id_grupo, id_profesor, id_materia })` | `insert` con `activo = true` |
| `cambiarActivoImparticion(id, activo)` | `update { activo }` |

## Errores esperados

| Situación | Mensaje |
| --- | --- |
| Clave de grupo repetida | «Ya existe un grupo con esa clave.» |
| Impartición repetida | «Ese profesor ya imparte esa materia en el grupo.» |
| Borrado con dependencias | «El registro tiene datos relacionados… desactívalo.» |

## Reglas

- No se eliminan registros con historial: se desactivan.
- El número de alumnos se captura manualmente; no hay lista nominal.
- Un grupo solo puede tener una sesión abierta a la vez (lo garantiza la base).
