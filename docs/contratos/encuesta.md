# Contrato: encuesta del alumno (anónima)

El alumno **no tiene cuenta**. Entra con la clave de su grupo y solo mientras exista una
sesión vigente. Todo el flujo pasa por tres endpoints RPC de la API; el alumno no puede leer tablas.

## Identidad anónima

- **Huella del dispositivo:** UUID generado en el navegador y guardado en
  `localStorage` (`eval-docente-dispositivo`). El servidor guarda su `md5` en
  `participacion.huella` y aplica `unique (id_sesion, huella)`.
- **Token de participación:** UUID devuelto por `fn_entrar_sesion` y guardado en
  `sessionStorage` (`eval-docente-token`). Permite recargar sin perder el avance.
- **Código de participación:** `grupo_numero` (`GTI171_1`, `GTI171_2`, …). El consecutivo
  se reinicia con cada sesión.

No se guarda nombre, matrícula, correo ni ningún dato del alumno.

## `fn_entrar_sesion(p_clave text, p_huella text)`

### Request

```json
{ "p_clave": "GTI171", "p_huella": "8f14e45f-ea4b-4c8b-9d1e-..." }
```

### Response exitosa

```json
{
  "ok": true,
  "codigo": "OK",
  "token": "uuid",
  "numero": 1,
  "participacion": "GTI171_1",
  "grupo": "GTI171",
  "num_alumnos": 32,
  "sesion": { "id_sesion": 12, "inicio": "...", "fin": "..." },
  "formulario": {
    "sesiones": [
      { "id_imparticion": 41, "profesor": "Ana Torres", "materia": "Base de Datos en la Nube" }
    ],
    "preguntas": [
      { "id_pregunta": 7, "numero": 1, "texto": "El profesor explica con claridad" }
    ]
  }
}
```

### Códigos de rechazo

| Código | Mensaje |
| --- | --- |
| `SIN_GRUPO` | «Escribe la clave de tu grupo.» |
| `DISPOSITIVO_INVALIDO` | «No pudimos identificar este dispositivo. Recarga la página.» |
| `GRUPO_INEXISTENTE` | «La clave del grupo no existe.» |
| `SIN_SESION` | «No hay una evaluación activa para el grupo GTI171 en este momento.» |
| `YA_ENVIADA` | «Ya enviaste la evaluación desde este dispositivo.» |

Si la sesión está `programada` y el horario ya comenzó, la función la abre.

## `fn_participacion(p_token uuid)`

Devuelve el mismo bloque anterior más:

```json
{ "enviada": false, "sesion_abierta": true }
```

`TOKEN_INVALIDO` indica que el enlace ya no sirve y obliga a volver a entrar con la clave.

## `fn_enviar_encuesta(p_token, p_respuestas, p_comentarios)`

### Request

```json
{
  "p_token": "uuid",
  "p_respuestas": [
    { "id_imparticion": 41, "id_pregunta": 7, "puntuacion": 9 }
  ],
  "p_comentarios": [
    { "id_imparticion": 41, "texto": "Comentario opcional" }
  ]
}
```

### Reglas

- Debe haber **una respuesta por cada par impartición × pregunta** del formulario
  (`preguntas × imparticiones activas`).
- `puntuacion` entero entre 1 y 10.
- Los ids deben pertenecer al grupo y al cuestionario de la sesión.
- Comentarios: máximo 500 caracteres y uno por impartición; vacío se ignora.
- Todas las validaciones ocurren antes de escribir: si algo falla, no se inserta ninguna
  respuesta ni comentario.
- Después de enviar, `participacion.enviada_en` queda fijado y el token no acepta cambios.

### Códigos

| Código | Significado |
| --- | --- |
| `ENVIADA` | Registro correcto; incluye `respuestas`. |
| `YA_ENVIADA` | Reenvío idempotente: no duplica datos. |
| `SESION_CERRADA` | La ventana ya cerró; no se registró nada. |
| `RESPUESTAS_INCOMPLETAS` | Falta alguna calificación. |
| `RESPUESTAS_INVALIDAS` | Respuestas repetidas o ajenas a la sesión. |
| `PUNTUACION_INVALIDA` | Valor fuera de 1–10. |
| `COMENTARIO_LARGO` | Texto de más de 500 caracteres. |
| `COMENTARIO_DUPLICADO` | Más de un comentario por profesor. |
| `COMENTARIO_INVALIDO` | Comentario para un profesor ajeno al grupo. |
| `SIN_FORMULARIO` | La sesión no tiene preguntas o profesores. |
| `TOKEN_INVALIDO` | Token inexistente. |

## Borrador local

El avance se guarda en `localStorage` bajo `eval-docente-borrador-<token>`:

```json
{
  "respuestas": { "41:7": 9 },
  "comentarios": { "41": "texto" },
  "guardadoEn": "2026-12-01T18:22:00.000Z"
}
```

Se limpia al enviar o al salir. No se comparte con otros dispositivos.

## Pantalla

`/evaluacion` es pública:

1. Entrada con la clave del grupo.
2. Tabla de calificaciones: cada fila es un profesor y cada columna una pregunta (P1…P12).
3. Un comentario opcional por profesor, con contador de 500 caracteres.
4. Envío con confirmación; no se muestra ningún resultado al alumno.
5. Verificación periódica (20 s y al volver a la pestaña) del estado de la sesión.

## Privacidad

- El alumno nunca ve promedios, respuestas de otros ni comentarios.
- Los reportes son exclusivos del administrador.
