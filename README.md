# Evaluación Docente — Universidad del Norte de Guanajuato

Aplicación Angular + API Node/Express sobre **TiDB Cloud** (compatible con MySQL 8) para
evaluar a los profesores de un grupo. El sistema tiene dos actores:

- **Panel administrativo:** abierto, sin inicio de sesión. Administra catálogos,
  cuestionarios, sesiones y resultados.
- **Alumno:** anónimo. Entra únicamente con la clave de su grupo mientras la evaluación está
  abierta y no ve resultados.

Los profesores no acceden al sistema. El administrador imprime **un PDF por profesor**.

## Requisitos

- Node.js 20+ y npm.
- Una base de datos TiDB Cloud Starter (MySQL-compatible, TLS obligatorio).

## Configuración

1. Instala dependencias:

   ```bash
   npm install
   ```

2. Copia `.env.example` como `.env` y completa las credenciales de TiDB:

   ```env
   TIDB_HOST=...
   TIDB_PORT=4000
   TIDB_USER=...
   TIDB_PASSWORD=...
   TIDB_DATABASE=test
   TIDB_SSL=true
   PORT=3000
   CORS_ORIGIN=http://localhost:4200
   ```

   El `.env` está ignorado por git. Nunca lo subas al repositorio.

3. Aplica el esquema y los datos iniciales:

   ```bash
   npm run db:tidb:apply -- --env-file ".env"
   ```

   Para revisar el estado de las tablas:

   ```bash
   npm run db:tidb:status -- --env-file ".env"
   ```

## Base de datos

El esquema vive en `db/` y está adaptado a TiDB/MySQL 8:

| Archivo | Contenido |
| --- | --- |
| `01_tidb_schema.sql` | Tablas, restricciones, índices y vistas |
| `05_tidb_seed.sql` | Catálogo y cuestionario oficial de 12 preguntas |

La lógica que antes vivía en funciones/triggers/RLS de Postgres ahora está en la API
(`server/src/index.mjs`): validación de respuestas, envío atómico, control de sesiones y
reportes.

## Desarrollo

```bash
npm run server -- --env-file ".env"   # API en http://localhost:3000
npm start                             # frontend en http://localhost:4200
npm run build                         # compila a dist/
npm run lint                          # análisis estático
npm test                              # pruebas unitarias (Vitest)
```

## Rutas

| Ruta | Acceso | Descripción |
| --- | --- | --- |
| `/` | Público | Redirige al panel administrativo |
| `/evaluacion` | Público | Encuesta anónima con clave de grupo |
| `/app/resultados` | Público | Reporte por profesor (imprimible) |
| `/app/sesiones` | Público | Sesiones, contadores y bitácora |
| `/app/cuestionarios` | Público | Cuestionarios versionados y sus preguntas |
| `/app/catalogos` | Público | Materias, profesores, grupos e imparticiones |

## Documentación

- `docs/modelo-datos.md`: tablas, endpoints y reglas.
- `docs/contratos/`: contrato de cada módulo con la API.

## Flujo de una evaluación

1. El administrador registra materias, profesores, grupos e imparticiones.
2. Publica el cuestionario de 12 preguntas.
3. Crea una sesión para el grupo con fecha y hora de inicio y fin.
4. Los alumnos entran a `/evaluacion` con la clave del grupo. Cada dispositivo recibe un
   consecutivo (`GTI171_1`, `GTI171_2`, …) y un token para continuar después.
5. Cada alumno califica de 0 a 10 las 12 preguntas de todos sus profesores y puede dejar un
   comentario por profesor.
6. Al enviar, la API valida todo y registra la encuesta de forma atómica. No se puede
   reenviar desde el mismo dispositivo.
7. El administrador entra a Resultados, elige un profesor y filtra por versión de
   cuestionario si lo necesita, e imprime su PDF.
