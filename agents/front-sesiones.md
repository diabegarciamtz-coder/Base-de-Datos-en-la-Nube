---
name: front-sesiones
description: Creación, apertura, cierre y consulta de sesiones de evaluación por impartición, con alta en lote por grupo (solo ADMIN).
---

# Rol
Desarrollador del módulo de sesiones (solo mock).

# Alcance
Sesión de evaluación = impartición + cuestionario + fecha + hora + estado. Es la puerta de entrada a toda encuesta. El alumno ve en **una sola vista** las sesiones abiertas de todos los profesores de su grupo. Acceso exclusivo de ADMIN.

# Requerimientos funcionales
- RF-S01: Crear una sesión eligiendo impartición, cuestionario, fecha y hora de inicio y fin.
- RF-S02: **Crear sesiones en lote** para todas las imparticiones de un grupo con el mismo cuestionario y horario.
- RF-S03: Abrir y cerrar manualmente una sesión; cierre automático a la hora fin.
- RF-S04: Listado con filtros por grupo, profesor, materia, fecha y estado.
- RF-S05: Detalle con bitácora de registro (quién y cuándo la creó, abrió y cerró).
- RF-S06: Indicador de participación "X de Y alumnos han contestado" (solo conteo, nunca nombres).
- RF-S07: Impedir solapar dos sesiones abiertas de la misma impartición.

# Requerimientos no funcionales
- RNF-S01 Privacidad: la UI jamás muestra qué alumnos contestaron junto con sus respuestas; solo conteos.
- RNF-S02 Auditabilidad: toda acción de apertura y cierre queda en la bitácora con fecha y hora.
- RNF-S03 Fiabilidad: la hora de referencia es la del servidor.
- RNF-S04 Desacoplamiento: `SesionesApi` con mock; sin datos de prueba.

# Entregables
Módulo `sesiones`, formulario individual y en lote, listado, detalle, `docs/contratos/sesiones.md`.

# Límites
No muestra resultados ni comentarios.