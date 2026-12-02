# Modelo de datos — Evaluación docente

El sistema tiene **dos actores**:

| Actor | Acceso | Cómo entra |
| --- | --- | --- |
| Administrador | Total: catálogos, cuestionarios, sesiones y resultados | Supabase Auth (correo + contraseña) |
| Alumno | Solo la encuesta de su grupo, mientras la sesión está abierta | Clave del grupo (sin cuenta) |

Los profesores **no** entran al sistema. El administrador genera e imprime un PDF por
profesor con sus resultados.

## Tablas

| Tabla | Propósito |
| --- | --- |
| `admin_perfil` | Perfil del administrador ligado a `auth.users`. Solo un perfil activo opera el panel. |
| `materia` | Catálogo de materias. |
| `profesor` | Catálogo de profesores (nombre y apellidos). |
| `grupo` | Grupo con clave única (p. ej. `GTI171`) y número de alumnos. |
| `imparticion` | Profesor + materia + grupo. Una fila por profesor que evalúa al grupo. |
| `cuestionario` | Versión del instrumento; solo el `activo` se usa en sesiones nuevas. |
| `pregunta` | Preguntas numeradas del cuestionario (12 en el cuestionario oficial). |
| `sesion` | Ventana de evaluación de un grupo entre `inicio` y `fin`. |
| `sesion_evento` | Bitácora automática: creada, abierta, cerrada. |
| `participacion` | Alumno anónimo: consecutivo por sesión, huella del dispositivo y token. |
| `respuesta` | Calificación 1–10 de una participación para una impartición y pregunta. |
| `comentario` | Un comentario opcional por participación e impartición. |

## Reglas principales

- **Un solo consecutivo por sesión.** `participacion.numero` se reinicia con cada
  `id_sesion`; el código que ve el alumno es `grupo_numero` (`GTI171_3`).
- **Un envío por dispositivo y sesión.** El navegador guarda un UUID local
  (`eval-docente-dispositivo`); el servidor lo convierte a `md5` en `participacion.huella`
  y aplica `unique (id_sesion, huella)`.
- **Envío atómico.** `fn_enviar_encuesta` valida todas las respuestas y comentarios antes de
  insertar; si algo falla no se escribe nada. Exige una calificación por cada par
  impartición × pregunta del formulario.
- **Ventana de tiempo.** El alumno solo puede entrar y enviar si `now()` está dentro de
  `[inicio, fin)` y la sesión está `abierta` (o `programada`, que se abre al entrar).
- **Comentarios etiquetados.** El reporte muestra `GTI171_3: texto`.

## Funciones RPC expuestas

| Función | Rol | Uso |
| --- | --- | --- |
| `fn_entrar_sesion(p_clave, p_huella)` | `anon`, `authenticated` | Valida la clave, abre la sesión si corresponde, asigna consecutivo y devuelve token + formulario. |
| `fn_participacion(p_token)` | `anon`, `authenticated` | Recupera el avance tras recargar la página. |
| `fn_enviar_encuesta(p_token, p_respuestas, p_comentarios)` | `anon`, `authenticated` | Registra la encuesta completa de forma atómica. |
| `fn_crear_sesion(...)` | administrador | Crea una sesión y la abre si el horario ya comenzó. |
| `fn_abrir_sesion(p_id_sesion)` | administrador | Abre una sesión y cierra la anterior del mismo grupo. |
| `fn_cerrar_sesion(p_id_sesion)` | administrador | Cierra la sesión. |
| `fn_es_admin()` | `authenticated` | Verdadero si el usuario tiene perfil activo. |

El rol `anon` **no tiene permisos sobre ninguna tabla**; solo ejecuta las tres funciones
públicas.

## Vistas de consulta

| Vista | Contenido |
| --- | --- |
| `v_sesion_resumen` | Sesión con grupo, cuestionario, estado, contador y envíos. |
| `v_sesion_actual` | Sesiones que en este instante admiten alumnos. |
| `v_participacion` | Participaciones con código `grupo_numero` y estado de envío. |
| `v_reporte_imparticion` | Una fila por sesión e impartición, con encuestas y promedio. |
| `v_reporte_alumno` | Una fila por alumno anónimo e impartición: `puntajes` (P1…P12), promedio y comentario. |
| `v_reporte_pregunta` | Promedio y número de respuestas por pregunta e impartición. |
| `v_reporte_profesor` | Totales por profesor, grupo y materia. |
| `v_comentario_etiquetado` | Comentario con etiqueta `grupo_numero: texto`. |

## Archivos SQL

| Archivo | Contenido |
| --- | --- |
| `db/00_drop.sql` | Borra objetos del esquema anterior y del nuevo. |
| `db/01_schema.sql` | Tablas, restricciones e índices. |
| `db/02_functions.sql` | RPCs, triggers y permisos de ejecución. |
| `db/03_views.sql` | Vistas de sesiones y reportes. |
| `db/04_rls.sql` | RLS: `anon` sin tablas, administrador con acceso total. |
| `db/05_seed.sql` | Catálogo real y cuestionario oficial de 12 preguntas. |
| `db/06_smoke_test.sql` | Pruebas SQL con `ROLLBACK`. |

## Aplicación de cambios

```bash
npm run db:check   # valida todo el SQL en Postgres en memoria (PGlite)
npm run db:test    # ejecuta las pruebas SQL contra Supabase
npm run db:apply   # aplica el esquema contra Supabase
```

`db:apply` y `db:test` usan `DATABASE_URL` de `--env-file <ruta>`, de la variable de
entorno o de `.env.local`. Guarda el archivo **fuera de OneDrive**:

```bash
npm run db:apply -- --env-file C:\Users\TU_USUARIO\.eval-docente.env
```
