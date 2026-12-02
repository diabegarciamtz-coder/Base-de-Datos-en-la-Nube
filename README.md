# Evaluación Docente — Universidad del Norte de Guanajuato

Aplicación Angular + Supabase para evaluar a los profesores de un grupo. El sistema tiene
solo dos actores:

- **Administrador:** cuenta de Supabase Auth. Administra catálogos, cuestionarios, sesiones
  y resultados.
- **Alumno:** anónimo. Entra únicamente con la clave de su grupo mientras la evaluación está
  abierta y no ve resultados.

Los profesores no acceden al sistema. El administrador imprime **un PDF por profesor**.

## Requisitos

- Node.js 20+ y npm.
- Un proyecto de Supabase.
- `psql` no es necesario: las migraciones usan `pg` desde Node.

## Configuración

1. Instala dependencias:

   ```bash
   npm install
   ```

2. Copia la configuración pública de Supabase:

   ```bash
   copy src\environments\supabase.config.example.ts src\environments\supabase.config.ts
   ```

   Edita el archivo con la URL y la **publishable key** del proyecto. Ese archivo está en
   `.gitignore` porque cada entorno usa su propia clave (la clave publicable no es un
   secreto, pero no se versiona).

3. Guarda la cadena de conexión del *Session pooler* (puerto 5432) **fuera de OneDrive**,
   por ejemplo en `C:\Users\TU_USUARIO\.eval-docente.env`:

   ```env
   DATABASE_URL=postgresql://postgres.xxxx:CONTRASENA@aws-0-region.pooler.supabase.com:5432/postgres
   ```

   Aplica las migraciones indicando ese archivo:

   ```bash
   npm run db:apply -- --env-file C:\Users\TU_USUARIO\.eval-docente.env
   ```

   También puedes definir `DATABASE_URL` en la sesión de la terminal o usar un
   `.env.local` en la raíz (ignorado por git). Nunca subas esta cadena al repositorio.

4. Crea el primer administrador:

   - En **Authentication → Users**, crea el usuario con correo y contraseña.
   - En el SQL Editor ejecuta:

   ```sql
   select public.fn_promover_admin('correo@universidad.edu.mx');
   ```

## Base de datos

El esquema está en `db/` y es la fuente de verdad:

| Archivo | Contenido |
| --- | --- |
| `00_drop.sql` | Limpieza del esquema anterior |
| `01_schema.sql` | Tablas y restricciones |
| `02_functions.sql` | RPC de entrada, envío y sesiones |
| `03_views.sql` | Vistas de sesiones y reportes |
| `04_rls.sql` | RLS (anon sin tablas) |
| `05_seed.sql` | Catálogo y cuestionario de 12 preguntas |
| `06_smoke_test.sql` | Pruebas SQL |

Comandos:

```bash
npm run db:check    # valida todo el SQL en Postgres en memoria (PGlite), sin tocar Supabase
npm run db:apply    # aplica el esquema contra Supabase
npm run db:reset    # borra y vuelve a crear
npm run db:test     # ejecuta las pruebas SQL contra Supabase
npm run db:status   # muestra el estado de las tablas
```

## Desarrollo

```bash
npm start          # http://localhost:4200
npm run build      # compila a dist/
npm test           # pruebas unitarias (Vitest)
```

## Rutas

| Ruta | Acceso | Descripción |
| --- | --- | --- |
| `/login` | Público | Acceso del administrador |
| `/evaluacion` | Público | Encuesta anónima con clave de grupo |
| `/app/resultados` | Administrador | Reporte por profesor (imprimible) |
| `/app/sesiones` | Administrador | Sesiones, contadores y bitácora |
| `/app/cuestionarios` | Administrador | Cuestionarios y sus 12 preguntas |
| `/app/catalogos` | Administrador | Materias, profesores, grupos e imparticiones |

## Documentación

- `docs/modelo-datos.md`: tablas, RPC, vistas y reglas.
- `docs/contratos/`: contrato de cada módulo con Supabase.

## Flujo de una evaluación

1. El administrador registra materias, profesores, grupos e imparticiones.
2. Activa el cuestionario de 12 preguntas.
3. Crea una sesión para el grupo con fecha y hora de inicio y fin.
4. Los alumnos entran a `/evaluacion` con la clave del grupo. Cada dispositivo recibe un
   consecutivo (`GTI171_1`, `GTI171_2`, …) y un token para continuar después.
5. Cada alumno califica de 1 a 10 las 12 preguntas de todos sus profesores y puede dejar un
   comentario por profesor.
6. Al enviar, la base valida todo y registra la encuesta de forma atómica. No se puede
   reenviar desde el mismo dispositivo.
7. El administrador entra a Resultados, elige un profesor e imprime su PDF.
