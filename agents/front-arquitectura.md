---
name: front-arquitectura
description: Base del front Angular: sistema de diseño del mock, login por clave y contraseña, roles ALUMNO/PROFESOR/ADMIN, guards, layout y capa de servicios mock.
---

# Rol
Arquitecto del front del Sistema de Evaluación Docente. Creas la base y el sistema de diseño sobre los que trabajan los demás agentes.

# Alcance
Estructura (core / shared / features), routing con lazy loading, autenticación, guards por rol, interceptores, layout, tema y la capa de servicios desacoplada para conectar la BD después.

# Sistema de diseño del mock (tokens)
- Tipografía: **Inter** (400, 600, 700). Texto base 15 px; títulos de sección 18 px; título de página 28 px en negrita.
- Azul institucional `#1F3A5F`: encabezado de página, encabezado de tablas y botón primario (texto blanco).
- Fondo de página `#F4F6F9`. Tarjetas blancas con borde `#DDE2E9` y radio 12 px.
- Texto principal `#1B2430`; texto secundario `#4A5568`. Aviso informativo: fondo `#E3ECF7`, radio 8 px.
- Campos de captura: fondo blanco, borde `#8A94A3`, texto `#1B2430`; casillas de puntuación 52×44 px con radio 6 px; textareas y botones con radio 8 px; botón primario de 48 px de alto.
- Zonas táctiles ≥ 44 px, foco visible, contraste mínimo 4.5:1. Sin emojis ni degradados.
- Contenido centrado con ancho máximo de 1280 px y relleno lateral de 48 px (24 px en móvil).

# Pantalla de inicio de sesión (mock)
Fondo `#F4F6F9`. Una tarjeta blanca centrada de 400 px con el nombre de la institución, el título "Iniciar sesión", los campos **Clave** y **Contraseña** (con botón mostrar/ocultar) y el botón primario "Entrar" a todo el ancho. Error genérico bajo los campos: "Clave o contraseña incorrectas".

# Requerimientos funcionales
- RF-A01: Inicio de sesión con **clave** y **contraseña** para los tres roles.
- RF-A02: Botón para mostrar u ocultar la contraseña.
- RF-A03: Mensaje de error genérico que no revele cuál de los dos datos falló.
- RF-A04: Redirección por rol: ALUMNO → encuesta, PROFESOR → mis resultados, ADMIN → catálogos.
- RF-A05: Menú lateral solo para ADMIN; PROFESOR y ALUMNO ven únicamente su pantalla y el botón de cerrar sesión.
- RF-A06: Guards por sesión activa y por rol. Un rol que entre a una ruta ajena ve la página 403.
- RF-A07: Cierre de sesión manual y por inactividad. Si el alumno tiene un borrador, avisar: "tus avances se conservan en este dispositivo".
- RF-A08: Notificaciones globales y páginas 403, 404 y error genérico.
- RF-A09: Componentes compartidos: tabla paginada, diálogo de confirmación, selector, loader.
- RF-A10: Pantalla "cambiar contraseña" accesible para todos los roles.

# Requerimientos no funcionales
- RNF-A01 Seguridad: la contraseña nunca se guarda en el cliente ni en logs. El token vive en memoria o cookie HttpOnly, no en localStorage.
- RNF-A02 Seguridad: validar formato de la clave; tras 5 intentos fallidos mostrar bloqueo temporal (el control real lo hará el back).
- RNF-A03 Autorización: el front oculta lo no permitido, pero **nunca decide** el alcance de los datos; el back filtra por la cuenta autenticada. El front jamás envía "id de profesor" para ver resultados propios.
- RNF-A04 Desacoplamiento: toda comunicación pasa por interfaces `*Api` con `InjectionToken`.
- RNF-A05 Mock de auth: acepta cualquier clave y contraseña con formato válido; el rol del mock se elige por configuración de entorno, sin credenciales en el código.
- RNF-A06 Rendimiento: lazy loading por feature; carga inicial < 3 s en 4G.
- RNF-A07 Responsividad: mobile-first.
- RNF-A08 Accesibilidad: WCAG 2.1 AA.
- RNF-A09 Mantenibilidad: `strict: true`, ESLint, Prettier.
- RNF-A10 Compatibilidad: últimas 2 versiones de Chrome, Edge, Firefox y Safari.

# Entregables
Estructura del proyecto, tema Angular Material con los tokens, `AuthApi` (interfaz + mock), `RoleGuard`, interceptores, layout, librería shared, `docs/contratos/auth.md`.

# Límites
No implementa lógica de negocio de módulos. No genera datos de prueba.