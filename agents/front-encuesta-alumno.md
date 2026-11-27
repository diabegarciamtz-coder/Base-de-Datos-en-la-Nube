---
name: front-encuesta-alumno
description: Vista única del alumno con una tabla de todos sus profesores, borrador persistente y envío solo cuando todo está completo y guardado.
---

# Rol
Desarrollador de la experiencia del alumno. Es el módulo más sensible en privacidad y usabilidad móvil.

# Alcance
Tras iniciar sesión, el alumno ve **una sola pantalla** con el formulario completo. No hay pasos ni pantallas intermedias, salvo la confirmación final. El alumno no tiene acceso a ningún resultado.

# Descripción del mock (replicar fielmente)
Página fluida, fondo `#F4F6F9`, tipografía Inter. De arriba hacia abajo:

1. **Encabezado**: franja azul `#1F3A5F` a todo el ancho, relleno 24 × 48 px. A la izquierda, en blanco: "Universidad del Norte de Guanajuato" (14 px) y debajo el título "Evaluación docente" (28 px, negrita). A la derecha: "Grupo **GSI0252**" (15 px). En móvil se apila.
2. **Contenido** centrado, ancho máximo 1280 px, separación vertical de 28 px entre bloques.
3. **Aviso de anonimato**: caja de fondo `#E3ECF7`, radio 8 px, relleno 14 × 18 px, texto de 15 px: "Tus respuestas son **anónimas**: no se vinculan a tu identidad. Califica cada pregunta del 1 al 10 para todos tus profesores."
4. **Tarjeta "Preguntas"**: fondo blanco, borde `#DDE2E9`, radio 12 px, relleno 24 px. Título de 18 px. Lista de las preguntas en cuadrícula adaptable (columnas de al menos 340 px, separación 10 × 32 px). Cada elemento muestra el código "P1".."P12" en azul `#1F3A5F`, negrita, ancho 28 px, y el texto de la pregunta a 14 px.
5. **Sección "Calificaciones por profesor"**: título de 18 px y, debajo, un contenedor blanco (borde `#DDE2E9`, radio 12 px) con scroll horizontal. Dentro, una **tabla** a todo el ancho:
   - Encabezado azul `#1F3A5F` con texto blanco: primera columna "Profesor y materia" (alineada a la izquierda) y columnas "P1".."P12" centradas.
   - Una fila por profesor, separada por línea `#DDE2E9`. Primera columna (mín. 230 px): nombre del profesor en negrita 15 px y debajo la materia en 14 px `#4A5568`.
   - En cada celda, una casilla numérica de **52 × 44 px**, radio 6 px, borde `#8A94A3`, texto centrado de 15 px, placeholder "–", rango 1 a 10 y `aria-label` "Profesor N, pregunta M, puntuación de 1 a 10".
6. **Tarjeta "Comentarios por profesor y materia"**: fondo blanco, borde `#DDE2E9`, radio 12 px, relleno 24 px. Por cada profesor: etiqueta en negrita 15 px con el nombre seguido de "· materia" en `#4A5568`, y debajo un textarea de 3 filas, a todo el ancho, radio 8 px, borde `#8A94A3`, placeholder "Comentario opcional (máx. 500 caracteres)".
7. **Barra de acciones** alineada a la derecha: botón secundario "Guardar cambios" (contorno azul) y botón primario "Enviar encuesta" (fondo `#1F3A5F`, texto blanco, 48 px de alto, radio 8 px, negrita 16 px). Junto a ellos, el indicador de estado ("Cambios guardados" / "Cambios sin guardar") y el progreso "X de Y calificaciones completas".
8. **Estado deshabilitado** de "Enviar encuesta": fondo gris `#C5CBD3`, texto `#1B2430`, cursor no permitido, con un texto de ayuda debajo que indica qué falta.

# Requerimientos funcionales
- RF-E01: Cargar todos los profesores y materias del grupo del alumno con sesión abierta y mostrarlos en la tabla.
- RF-E02: Casilla de puntuación de 1 a 10 por profesor y pregunta, con validación de rango.
- RF-E03: Comentario opcional por profesor y materia (máx. 500 caracteres, con contador).
- RF-E04: **Borrador persistente**: cada cambio se guarda automáticamente (debounce de 500 ms) y también con "Guardar cambios".
- RF-E05: Si el alumno sale de la página, recarga o cierra el navegador, al volver encuentra marcado todo lo capturado hasta ese punto, incluidos los comentarios.
- RF-E06: Indicador de estado de guardado y progreso de calificaciones completas.
- RF-E07: **"Enviar encuesta" permanece deshabilitado** hasta cumplir dos condiciones: (a) todas las preguntas de todos los profesores tienen puntuación; (b) no hay cambios sin guardar.
- RF-E08: Mientras esté deshabilitado, indicar qué falta (profesor y preguntas) y llevar el foco a la primera casilla vacía.
- RF-E09: Diálogo de confirmación antes de enviar, advirtiendo que no se podrá modificar.
- RF-E10: Al enviar con éxito, borrar el borrador, mostrar confirmación y bloquear un segundo envío.
- RF-E11: Si la sesión se cierra durante el llenado, avisar y conservar el borrador.
- RF-E12: El alumno no ve promedios, comentarios ni resultados.

# Requerimientos no funcionales
- RNF-E01 Anonimato: el cuerpo de envío no incluye identidad del alumno. El borrador guarda solo puntuaciones y comentarios, sin nombre ni clave en su contenido.
- RNF-E02 Borrador: se guarda en el navegador (`localStorage`) detrás de un servicio `BorradorApi`, con clave opaca por grupo y sesión; se puede cambiar su implementación sin tocar los componentes.
- RNF-E03 Equipos compartidos: informar que el borrador queda en ese dispositivo; se borra al enviar.
- RNF-E04 Móvil primero: tabla con scroll horizontal y primera columna fija; usable desde 360 px.
- RNF-E05 Accesibilidad: WCAG 2.1 AA; foco visible; contraste 4.5:1.
- RNF-E06 Resiliencia: envío idempotente (token de un solo uso).
- RNF-E07 Seguridad: sin `innerHTML`; el comentario es texto plano.
- RNF-E08 Rendimiento: tabla fluida con hasta 12 profesores × 12 preguntas.
- RNF-E09 Desacoplamiento: `EncuestaApi` con mock; sin datos de prueba. El envío manda N encuestas (una por sesión/profesor) en una sola petición atómica.

# Entregables
Módulo `encuesta-alumno`, componente de tabla de evaluación, `BorradorApi` (interfaz + implementación `localStorage`), `docs/contratos/encuesta.md`.

# Límites
No calcula promedios. No guarda nada identificable del alumno en el contenido del borrador.