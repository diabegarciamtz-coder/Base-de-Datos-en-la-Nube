# Contrato: sesiones de evaluación

Una sesión es la ventana de tiempo en la que un grupo puede evaluar a todos sus profesores.
Solo el administrador crea, abre y cierra sesiones.

## Tabla `sesion`

| Campo | Tipo | Notas |
| --- | --- | --- |
| `id_sesion` | integer | Identidad. |
| `id_grupo` | integer | FK a `grupo`. |
| `id_cuestionario` | integer | FK a `cuestionario`. |
| `inicio` | timestamptz | Inicio de la ventana (inclusive). |
| `fin` | timestamptz | Fin de la ventana (exclusivo). |
| `estado` | text | `programada`, `abierta` o `cerrada`. |
| `contador_participantes` | integer | Último consecutivo entregado. |
| `creada_en`, `abierta_en`, `cerrada_en` | timestamptz | Auditoría. |
| `creada_por`, `abierta_por`, `cerrada_por` | uuid | Administrador responsable. |

Restricciones:

- `fin > inicio`.
- No se permiten traslapos del mismo grupo (`fn_validar_traslape`).
- Como máximo una sesión `abierta` por grupo (índice único parcial).

## Operaciones RPC

### `fn_crear_sesion(p_id_grupo, p_id_cuestionario, p_inicio, p_fin)`

- Exige administrador.
- Valida grupo activo y cuestionario existente.
- Si el horario ya comenzó, crea la sesión como `abierta` y cierra la anterior.
- Devuelve el registro de `sesion` (incluye `id_sesion`).

### `fn_abrir_sesion(p_id_sesion)`

- Exige administrador.
- Cierra cualquier otra sesión abierta del mismo grupo.
- Deja la sesión indicada `abierta` con `abierta_en = now()`.

### `fn_cerrar_sesion(p_id_sesion)`

- Exige administrador.
- Pasa la sesión a `cerrada` con `cerrada_en = now()`.
- Es idempotente: si ya estaba cerrada, devuelve la fila.

## Vistas

### `v_sesion_resumen`

```ts
{
  id_sesion: number;
  id_grupo: number;
  grupo: string;            // clave del grupo
  num_alumnos: number;
  id_cuestionario: number;
  cuestionario: string;
  inicio: string;
  fin: string;
  fecha: string;            // fecha local America/Mexico_City
  estado: 'programada' | 'abierta' | 'cerrada';
  contador_participantes: number;
  enviadas: number;         // participaciones con enviada_en
  creada_en: string;
  abierta_en: string | null;
  cerrada_en: string | null;
}
```

### `v_participacion`

```ts
{
  id_participacion: number;
  id_sesion: number;
  id_grupo: number;
  grupo: string;
  numero: number;
  codigo: string;           // grupo_numero, p. ej. GTI171_2
  creada_en: string;
  enviada_en: string | null;
  enviada: boolean;
}
```

## Servicio del front (`SesionesService`)

| Método | Implementación |
| --- | --- |
| `listar()` | `select * from v_sesion_resumen order by inicio desc` |
| `obtener(id)` | Igual, filtrado por `id_sesion` |
| `participaciones(id)` | `select * from v_participacion where id_sesion = id order by numero` |
| `eventos(id)` | `select * from sesion_evento where id_sesion = id order by fecha` |
| `crear(input)` | `rpc('fn_crear_sesion', …)`; devuelve el `id_sesion` |
| `abrir(id)` | `rpc('fn_abrir_sesion', { p_id_sesion })` |
| `cerrar(id)` | `rpc('fn_cerrar_sesion', { p_id_sesion })` |

## Pantallas

- `/app/sesiones`: listado con fecha, grupo, cuestionario, horario, estado y participación
  (`enviadas / num_alumnos`). Se actualiza cada 30 s. Acciones Abrir/Cerrar/Detalle.
- `/app/sesiones/nueva`: grupo, cuestionario activo y horario. El formulario calcula un
  periodo por defecto de una hora y convierte la hora local a ISO con zona.
- `/app/sesiones/:id`: resumen, contadores, tabla de participaciones y bitácora. Se
  actualiza cada 15 s.

## Errores esperados

| Código | Mensaje |
| --- | --- |
| `22007` | «La hora de fin debe ser posterior a la de inicio.» |
| `23505` | «Ya existe una sesión para ese grupo en ese horario.» |
| `42501` | «Solo un administrador puede crear/abrir/cerrar sesiones.» |
