# Contrato: autenticación

El panel administrativo usa correo y contraseña contra la tabla `admin_perfil`. No hay
registro público: la cuenta se crea/actualiza desde las variables `ADMIN_EMAIL`,
`ADMIN_PASSWORD` y `ADMIN_NAME` al iniciar la API.

## Tabla `admin_perfil`

| Campo | Tipo | Notas |
| --- | --- | --- |
| `id` | char(36) | UUID del perfil. |
| `email` | varchar(190) | Único; `NULL` para el perfil interno de auditoría. |
| `password_hash` | varchar(255) | `scrypt$sal$hash`; nunca texto plano. |
| `nombre` | text | Nombre visible en el panel. |
| `activo` | tinyint(1) | Un perfil inactivo no puede iniciar sesión. |
| `creado_en` | datetime(6) | Auditoría. |

## Endpoints

| Método | Ruta | Uso |
| --- | --- | --- |
| `POST` | `/api/auth/login` | Recibe `{ email, password }`; responde `{ token, usuario }`. |
| `GET` | `/api/auth/me` | Devuelve el perfil del token (`Authorization: Bearer …`). |
| `POST` | `/api/auth/logout` | El cliente descarta el token; la API responde `{ ok: true }`. |

El token es un HMAC-SHA256 firmado con `AUTH_TOKEN_SECRET` y incluye `sub` (id), `email`,
`nombre` y `exp` (12 horas).

## Reglas

- La contraseña se verifica con `scrypt` y comparación en tiempo constante.
- Tras 10 intentos fallidos desde una misma IP, el login responde `429` durante 15 minutos.
- Los endpoints de administración (`/api/catalogos`, `/api/sesiones`, `/api/cuestionarios`
  y `/api/reportes`) exigen token válido y un perfil `activo`.
- La encuesta anónima (`/api/rpc/...`) y `/api/cuestionarios/activo` no exigen token.

## Front

`AuthService` expone `login()`, `logout()`, `init()` e `isAuthenticated()`. El token se
guarda en `localStorage` con la clave `eval-admin-token`. Los guards `adminGuard` y
`loginGuard` protegen `/app/...` y `/login` respectivamente.
