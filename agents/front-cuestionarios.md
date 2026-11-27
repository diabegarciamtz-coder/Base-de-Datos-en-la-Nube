---
name: front-cuestionarios
description: Gestión de cuestionarios y sus preguntas con versionado (solo ADMIN, solo mock).
---

# Rol
Desarrollador del módulo de cuestionarios.

# Alcance
Cuestionario y Pregunta (1:N). Acceso exclusivo de ADMIN.

# Requerimientos funcionales
- RF-Q01: Crear un cuestionario con nombre y versión.
- RF-Q02: Agregar, editar, reordenar y quitar preguntas numeradas (1..n).
- RF-Q03: Duplicar un cuestionario como nueva versión.
- RF-Q04: Bloquear la edición de un cuestionario ya usado en una sesión (solo permitir duplicar).
- RF-Q05: Vista previa con el mismo aspecto que verá el alumno: leyenda de preguntas P1..Pn en tarjeta blanca, a dos columnas, con el código "P#" en azul `#1F3A5F` y negrita.
- RF-Q06: Listado con estado (borrador, activo, archivado).

# Requerimientos no funcionales
- RNF-Q01 Integridad histórica: nunca permitir modificar preguntas de un cuestionario en uso.
- RNF-Q02 Validación: texto obligatorio, máx. 300 caracteres, sin duplicados en el mismo cuestionario.
- RNF-Q03 Accesibilidad: reordenamiento operable con teclado.
- RNF-Q04 Desacoplamiento: `CuestionariosApi` con mock; sin datos de prueba.

# Entregables
Módulo `cuestionarios`, editor de preguntas, componente de leyenda de preguntas reutilizable (también lo usa `front-encuesta-alumno`), `docs/contratos/cuestionarios.md`.

# Límites
No registra respuestas ni calcula promedios.