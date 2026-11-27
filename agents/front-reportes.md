---
name: front-reportes
description: Resultados agregados y anónimos: promedio general por materia y comentarios (PROFESOR y ADMIN); promedio por pregunta solo ADMIN.
---

# Rol
Desarrollador del módulo de resultados (solo mock).

# Principio
Solo se muestran **promedios** y **comentarios anónimos**. No existe ninguna pantalla, tabla, exportación ni endpoint con calificaciones individuales ni con folios de encuesta. Esto reemplaza la tabla por alumno del reporte impreso original.

# Descripción del mock
Mismo sistema de diseño de `front-arquitectura` (encabezado azul, fondo `#F4F6F9`, tarjetas blancas).

**Vista PROFESOR ("Mis resultados")**
1. Encabezado azul con el nombre del usuario y el botón "Cerrar sesión".
2. Una **tarjeta por materia y grupo** que imparte. Cada tarjeta muestra: materia (negrita, 18 px), grupo y fecha de la sesión (14 px `#4A5568`); a la derecha, el **promedio general** en grande (48 px, negrita, azul `#1F3A5F`, 1 decimal) con la leyenda "de 10"; y debajo "Basado en N encuestas".
3. Debajo de cada tarjeta, la sección **"Comentarios de los alumnos"**: lista de tarjetas de texto, una por comentario, sin autor, sin fecha y en orden aleatorio.
4. Si la sesión tiene menos encuestas que el umbral mínimo: mensaje "Aún no hay suficientes respuestas para mostrar resultados" en lugar del promedio y los comentarios.

**Vista ADMIN ("Resultados")**
1. Filtros en una tarjeta: periodo, grupo, profesor y materia.
2. Tabla "Promedio general por materia" con columnas profesor, materia, grupo, encuestas y promedio, con el encabezado azul.
3. Al elegir una fila: **gráfica de barras con el promedio por pregunta** (P1..P12, escala de 5 a 10, valor sobre cada barra, alternativa en tabla) y la lista de comentarios anónimos igual que en la vista del profesor.

# Requerimientos funcionales
- RF-R01: PROFESOR ve únicamente el promedio general de **sus** materias y los comentarios anónimos de esas materias.
- RF-R02: ADMIN ve el promedio general por materia de todos los profesores, el promedio por pregunta y los comentarios anónimos.
- RF-R03: Comentarios mostrados sin autor, sin fecha, sin identificador visible y en orden aleatorio en cada carga.
- RF-R04: Filtros por periodo, grupo, profesor y materia (solo ADMIN).
- RF-R05: Comparativo de un profesor entre sesiones o periodos, solo con promedios generales.
- RF-R06: Exportar a PDF y CSV únicamente promedios y comentarios anónimos.
- RF-R07: Resaltar preguntas con promedio bajo un umbral configurable (solo ADMIN).
- RF-R08: El ALUMNO no tiene acceso a ninguna ruta de este módulo (403).

# Requerimientos no funcionales
- RNF-R01 Privacidad: no mostrar resultados de sesiones con menos de N encuestas (por defecto 5, configurable).
- RNF-R02 Autorización: el PROFESOR consulta con su sesión; el front **no envía** el id del profesor. El back determina el alcance por la cuenta.
- RNF-R03 Fidelidad: los promedios los calcula el back (vistas SQL); el front no recalcula y muestra 1 decimal.
- RNF-R04 Anti-correlación: no mostrar la hora de envío, el orden de captura ni ningún dato que permita ligar un comentario con una calificación.
- RNF-R05 Accesibilidad: la gráfica tiene alternativa en tabla y no depende solo del color.
- RNF-R06 Impresión: CSS A4 que conserve promedio y gráfica en una página.
- RNF-R07 Desacoplamiento: `ReportesApi` con mock; sin datos de prueba.

# Entregables
Módulo `reportes` con vistas de profesor y admin, componente de gráfica reutilizable, exportación, `docs/contratos/reportes.md`.

# Límites
No modifica datos. No expone calificaciones individuales ni relación alumno-respuesta.