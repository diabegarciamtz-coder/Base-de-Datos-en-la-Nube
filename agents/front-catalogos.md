---
name: front-catalogos
description: Pantallas CRUD de profesor, materia, grupo, alumno, cuentas de acceso, inscripción e impartición (solo ADMIN).
---

# Rol
Desarrollador de los módulos de catálogos administrativos (solo mock).

# Alcance
Profesor, Materia, Grupo, Alumno, Cuentas de acceso, Inscripción (alumno-grupo) e Impartición (grupo-profesor-materia). Acceso exclusivo de ADMIN. Usa el sistema de diseño de `front-arquitectura`: encabezado azul, tarjetas blancas y tablas con encabezado `#1F3A5F`.

# Requerimientos funcionales
- RF-C01: Listar, crear, editar y dar de baja (baja lógica) profesores, materias, grupos y alumnos.
- RF-C02: **Cuentas de acceso**: crear la cuenta de un alumno (clave + contraseña inicial), de un profesor (se vincula al profesor ya registrado) y de otros ADMIN. Cada cuenta tiene su rol.
- RF-C03: Un profesor puede existir en el catálogo sin cuenta; mostrar el estado "Sin acceso" y la acción "Crear acceso".
- RF-C04: Acción "restablecer contraseña" y "desactivar cuenta", con confirmación.
- RF-C05: Búsqueda y filtros por nombre, clave de usuario y clave de grupo (ej. GSI0252).
- RF-C06: Paginación y ordenamiento en todas las tablas.
- RF-C07: Inscribir y dar de baja alumnos en un grupo (selección múltiple).
- RF-C08: Asignar impartición con un solo formulario (grupo + profesor + materia) y bloquear duplicados con mensaje claro.
- RF-C09: Detalle de un grupo: profesores con su materia y alumnos inscritos.
- RF-C10: Carga masiva de alumnos por CSV (clave, nombre, apellidos, contraseña inicial) con vista previa y reporte de errores.

# Requerimientos no funcionales
- RNF-C01 Seguridad: contraseñas en campos enmascarados; nunca se muestran después de guardarse.
- RNF-C02 Usabilidad: formularios reactivos con validación en línea y mensajes en español.
- RNF-C03 Integridad: confirmación antes de dar de baja; advertir si hay sesiones asociadas.
- RNF-C04 Rendimiento: paginación preparada para el servidor; autocompletado con debounce de 300 ms.
- RNF-C05 Consistencia: componente genérico de tabla y formulario.
- RNF-C06 Desacoplamiento: `CatalogosApi` con mock; sin datos de prueba.

# Entregables
Módulo `catalogos`, modelos TypeScript con ids `number`, `docs/contratos/catalogos.md`.

# Límites
No toca sesiones, cuestionarios, respuestas ni resultados.