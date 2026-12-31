# Guía para agentes de código

El sitio usa Astro 7 con renderizado en servidor, React para la interacción y PostgreSQL en Neon. No usa Next.js. El [README](README.md) explica la instalación, la API y dónde está cada cosa.

## Reglas

- No añadas datos personales, credenciales, muestras ni enlaces a archivos filtrados en código, fichas, pruebas, issues o commits. Usa datos ficticios.
- No conviertas una denuncia en un hecho. El incidente, la filtración y las personas afectadas se evalúan por separado, según [los criterios](src/pages/criterios.astro).
- Cada hecho de la cronología y cada análisis enlaza una fuente incluida en la misma ficha. `lib/validate.mjs` lo comprueba.
- En desarrollo, las páginas y la API de consulta funcionan sin `DATABASE_URL` y leen `data.json`. Conserva ese modo. Producción y las rutas de escritura necesitan la base.
- No llames a las rutas de escritura del sitio publicado para probar cambios.
- Los textos, las pruebas y los mensajes de commit van en español.

## Comprobaciones

```sh
bun install --frozen-lockfile
bun run test
bun run build
```

Si cambias `schema.sql`, `lib/store.mjs` o las consultas, ejecuta también `node qa/postgres.mjs`. Si cambias la interfaz, ejecuta `qa/browser.cjs` con el servidor de desarrollo activo. El README detalla ambos pasos.

`scripts/init.mjs` separa `schema.sql` por punto y coma con salto de línea. Escribe cada función en una sola línea.

`tests/` y `qa/` fijan recuentos y casos concretos. Revísalos si cambias `data.json`.
