# Contrato: autenticación

Base: `/api/auth`. Todas las respuestas usan JSON. Los ids son `number`.

## POST `/auth/login`

Request:

```json
{ "clave": "ABC123", "contrasena": "********" }
```

Response 200:

```json
{
  "token": "string",
  "usuario": {
    "id": 1,
    "clave": "ABC123",
    "nombre": "string",
    "rol": "ALUMNO | PROFESOR | ADMIN",
    "grupoId": 0
  },
  "expiraEn": "2026-01-01T12:00:00.000Z"
}
```

Errores: 400 si el formato de clave o contraseña es inválido, 401 si las credenciales no son válidas, 423 si hay bloqueo temporal. El mensaje de error debe ser genérico: `Clave o contraseña incorrectas`.

## POST `/auth/logout`

Request: vacío. Response 204. Invalida el token de la sesión actual.

## GET `/auth/perfil`

Request: token en `Authorization: Bearer <token>`. Response 200 con el objeto `usuario` descrito arriba.

## POST `/auth/cambiar-contrasena`

Request:

```json
{ "actual": "********", "nueva": "********" }
```

Response 204. La contraseña nunca se devuelve ni se registra en logs.

## Reglas de seguridad

- El token se mantiene en memoria o cookie HttpOnly; el front no lo escribe en `localStorage`.
- El rol y el alcance de datos los decide el backend a partir de la cuenta autenticada.
- El front no envía identificadores de profesor para consultar resultados propios.
