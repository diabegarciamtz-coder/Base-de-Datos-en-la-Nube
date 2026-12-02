# Contrato: autenticación

La autenticación del panel usa **Supabase Auth** con correo y contraseña. No existen cuentas de
alumno ni de profesor.

## Inicio de sesión

```ts
await supabase.auth.signInWithPassword({ email, password });
```

Tras autenticar, el front consulta el perfil:

```ts
supabase
  .from('admin_perfil')
  .select('id, nombre, activo')
  .eq('id', user.id)
  .eq('activo', true)
  .maybeSingle();
```

Si no hay perfil activo, el front cierra la sesión y muestra:

> Esta cuenta no tiene perfil de administrador activo.

## Restauración

`AuthService.init()` lee la sesión persistida (`getSession`), valida el perfil y expone:

- `usuario()`: `AdminPerfil | null`.
- `isAuthenticated()`: `boolean`.
- `cargando()`: `boolean`.

`app.config.ts` ejecuta `init()` con `provideAppInitializer`.

## Guardas

| Guarda | Comportamiento |
| --- | --- |
| `adminGuard` | Exige sesión y perfil activo. Si no, redirige a `/login?returnUrl=...`. |
| `loginGuard` | Si ya hay administrador, redirige a `/app/resultados`. |

## Cierre de sesión

```ts
await supabase.auth.signOut();
```

## Crear el primer administrador

1. Crear el usuario en **Supabase → Authentication → Users**.
2. Ejecutar en el SQL Editor:

```sql
select public.fn_promover_admin('correo@universidad.edu.mx');
```

`fn_promover_admin` inserta o reactiva la fila en `admin_perfil`. No está expuesta a
`anon` ni a `authenticated`.

## Reglas de seguridad

- La publishable key solo permite lo que permiten las políticas RLS.
- `anon` no puede leer tablas; el alumno únicamente ejecuta RPC.
- El rol y el alcance se derivan de `auth.uid()` y `admin_perfil`, nunca del cliente.
- La contraseña no se registra en logs ni se devuelve.
