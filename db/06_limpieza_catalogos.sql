-- 06_limpieza_catalogos.sql - Corrige duplicados y textos dañados en catálogos.
-- Es idempotente: se puede ejecutar varias veces sin efectos secundarios.

-- Elimina materias duplicadas o con texto dañado que no tengan asignaciones.
DELETE FROM materia
WHERE nombre IN (
    'A%tica y Legislacion en Tecnologias de la Informacion',
    'Inglisis VI'
  )
  AND id_materia NOT IN (SELECT id_materia FROM imparticion);

-- Nombres correctos con acentos (la colación es insensible a acentos).
UPDATE materia SET nombre = 'Seguridad Informática'
WHERE nombre = 'Seguridad Informatica';

UPDATE materia SET nombre = 'Ética y Legislación en Tecnologías de la Información'
WHERE nombre = 'Etica y Legislacion en Tecnologias de la Informacion';

UPDATE materia SET nombre = 'Formulación de Proyectos de Tecnologías'
WHERE nombre = 'Formulacion de Proyectos de Tecnologias';

UPDATE materia SET nombre = 'Inglés VI'
WHERE nombre = 'Ingles VI';
