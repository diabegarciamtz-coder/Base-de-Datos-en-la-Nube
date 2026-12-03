# Modelo de datos — Evaluación docente

El sistema tiene **dos actores**:

| Actor | Acceso | Cómo entra |
| --- | --- | --- |
| Panel administrativo | Total: catálogos, cuestionarios, sesiones y resultados | Correo y contraseña |
| Alumno | Solo la encuesta de su grupo, mientras la sesión está abierta | Clave del grupo (sin cuenta) |

Los profesores **no** entran al sistema. El administrador genera e imprime un PDF por
profesor con sus resultados.

## Tablas

| Tabla | Propósito |
| --- | --- |
| `admin_perfil` | Cuentas del panel: correo, hash de contraseña y estado. Incluye un perfil interno "sistema" para auditoría. |
| `materia` | Catálogo de materias. |
| `profesor` | Catálogo de profesores (nombre y apellidos). |
| `grupo` | Grupo con clave única (p. ej. `GTI171`) y número de alumnos. |
| `imparticion` | Profesor + materia + grupo. Una fila por profesor que evalúa al grupo. |
| `cuestionario` | Versión del instrumento; solo el `activo` se usa en sesiones nuevas. |
| `pregunta` | Preguntas numeradas del cuestionario (12 en el cuestionario oficial). |
| `sesion` | Ventana de evaluación de un grupo entre `inicio` y `fin`. |
| `sesion_evento` | Bitácora automática: creada, abierta, cerrada. |
| `participacion` | Alumno anónimo: consecutivo por sesión, huella del dispositivo y token. |
| `respuesta` | Calificación 0–10 de una participación para una impartición y pregunta. |
| `comentario` | Un comentario opcional por participación e impartición. |

Además existen las tablas de versionado `version_cuestionario`, `pregunta_version` y
`version_actual`, que relacionan cada versión publicada con sus preguntas y con la versión
vigente.

## Reglas principales

- **Un solo consecutivo por sesión.** `participacion.numero` se reinicia con cada
  `id_sesion`; el código que ve el alumno es `grupo_numero` (`GTI171_3`).
- **Un envío por dispositivo y sesión.** El navegador guarda un UUID local
  (`eval-docente-dispositivo`); el servidor lo convierte a `md5` en `participacion.huella`
  y aplica `unique (id_sesion, huella)`.
- **Envío atómico.** `fn_enviar_encuesta` valida todas las respuestas y comentarios antes de
  insertar; si algo falla no se escribe nada. Exige una calificación de 0 a 10 por cada par
  impartición–pregunta del formulario.
- **Ventana de tiempo.** El alumno solo puede entrar y enviar si `NOW(6)` está dentro de
  `[inicio, fin)` y la sesión está `abierta` (o `programada`, que se abre al entrar).
- **Comentarios etiquetados.** El reporte muestra `GTI171_3: texto`.

## API

La API vive en `server/src/index.mjs` y se ejecuta con `npm run server`.

| Método | Ruta | Uso |
| --- | --- | --- |
| `POST` | `/api/auth/login` | Valida correo y contraseña; devuelve token y perfil. |
| `GET` | `/api/auth/me` | Devuelve el perfil del token (`Authorization: Bearer …`). |
| `POST` | `/api/auth/logout` | Cierra la sesión en el cliente. |
| `POST` | `/api/rpc/fn_entrar_sesion` | Valida la clave, abre la sesión si corresponde, asigna consecutivo y devuelve token + formulario. |
| `POST` | `/api/rpc/fn_participacion` | Recupera el avance tras recargar la página. |
| `POST` | `/api/rpc/fn_enviar_encuesta` | Registra la encuesta completa de forma atómica. |
| `GET/POST/PATCH` | `/api/catalogos/...` | CRUD de materias, profesores, grupos e imparticiones (requiere sesión). |
| `GET/POST` | `/api/sesiones` | Listado, detalle, apertura, cierre y bitácora de sesiones (requiere sesión). |
| `GET/POST/PUT/PATCH` | `/api/cuestionarios` | Cuestionarios versionados y sus preguntas (requiere sesión). |
| `GET` | `/api/cuestionarios/activo` | Versión vigente usada por la encuesta (público). |
| `GET/POST` | `/api/reportes/...` | Profesores, sesiones y reporte por profesor/versión (requiere sesión). |
| `GET` | `/api/health` | Estado de la conexión con TiDB. |

Las rutas del panel exigen `Authorization: Bearer <token>`; las de la encuesta anónima y
`/api/cuestionarios/activo` son públicas.

## Vistas de consulta

| Vista | Contenido |
| --- | --- |
| `v_sesion_resumen` | Sesión con grupo, cuestionario, estado, contador y envíos. |
| `v_sesion_actual` | Sesiones que en este instante admiten alumnos. |
| `v_participacion` | Participaciones con código `grupo_numero` y estado de envío. |
| `v_reporte_imparticion` | Una fila por sesión e impartición, con encuestas y promedio. |
| `v_reporte_alumno` | Una fila por alumno anónimo e impartición: puntajes, promedio y comentario. |
| `v_reporte_pregunta` | Promedio y número de respuestas por pregunta e impartición. |
| `v_reporte_profesor` | Totales por profesor, grupo y materia. |
| `v_comentario_etiquetado` | Comentario con etiqueta `grupo_numero: texto`. |

## Aplicación de cambios

```bash
npm run db:tidb:apply -- --env-file ".env"   # esquema + seed
npm run db:tidb:status -- --env-file ".env"  # conteos de tablas
```
