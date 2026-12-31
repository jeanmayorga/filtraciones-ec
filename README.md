[![Filtraciones EC · Casos y alertas por año y últimas fichas del registro de Ecuador](.github/portada.png)](https://filtraciones.ec/)

<h1 align="center">Filtraciones EC</h1>

<p align="center">
  Diseño basado en <strong><a href="https://github.com/midudev/brechas.es">brechas.es</a></strong>
  de <a href="https://github.com/midudev">@midudev</a>.
</p>

<p align="center">
  <a href="https://filtraciones.ec/filtraciones">Explorar casos</a> ·
  <a href="https://filtraciones.ec/reportar">Aportar una fuente</a> ·
  <a href="https://filtraciones.ec/guias">Guías de protección</a> ·
  <a href="https://filtraciones.ec/datos">API y datos</a>
</p>

[Filtraciones EC](https://filtraciones.ec/) reúne noticias, comunicados y respuestas oficiales para responder tres preguntas sobre cada caso. ¿Qué ocurrió? ¿Qué evidencia hay de que se expusieron datos? ¿Qué puedes hacer si usas el servicio afectado?

Cada ficha incluye una cronología y enlaces a las fuentes originales. **Un incidente confirmado puede tener una filtración todavía en investigación.** Por eso el registro evalúa por separado el incidente, la evidencia de exposición y la gravedad potencial. Consulta la [metodología](https://filtraciones.ec/criterios) para entender los criterios de publicación.

> [!IMPORTANT]
> El registro documenta incidentes. No permite buscar personas por nombre, cédula o correo. Evita incluir datos personales, credenciales, muestras o enlaces a archivos filtrados en consultas, reportes, issues y pull requests.

## Cómo contribuir

- **Para aportar una noticia o corregir una ficha**, [envía una fuente pública](https://filtraciones.ec/reportar). Si el caso ya existe, abre su ficha para vincular el aporte. La revisión editorial puede realizarla un asistente de inteligencia artificial.
- **Para reportar un error del sitio**, [abre un issue](https://github.com/jeanmayorga/filtraciones-ec/issues) con la ruta, los pasos para reproducirlo y el resultado esperado. Usa datos ficticios en los ejemplos.
- **Para mejorar el código o la documentación**, haz un fork, crea una rama y abre un pull request. Explica el cambio y cómo lo probaste. Si modificas la interfaz, incluye una captura sin información privada.

## Desarrollo local

Necesitas [Node.js](https://nodejs.org/) 22.23.4 o posterior y [Bun](https://bun.sh/) 1.3.11. Si hiciste un fork, usa su URL en el primer comando.

```sh
git clone https://github.com/jeanmayorga/filtraciones-ec.git
cd filtraciones-ec
bun install --frozen-lockfile
bun run dev
```

Abre [localhost:3000](http://localhost:3000/). **Puedes explorar el registro y probar la API sin credenciales.** En este modo, el sitio lee [data.json](data.json). Puedes consultar el número de fichas cargadas en [la API de salud local](http://localhost:3000/api/salud).

El sitio publicado consulta Neon. Editar el archivo local no modifica las fichas publicadas. Para consultar los datos más recientes, usa la API pública.

## Consultar los datos

Por ejemplo, para encontrar incidentes confirmados cuya filtración sigue en investigación, ejecuta

```sh
curl -fsS 'https://filtraciones.ec/api/casos?incidente=confirmado&filtracion=en_investigacion'
```

La respuesta incluye el número de coincidencias (`total`), la fecha de actualización del registro (`actualizado`) y las fichas (`casos`). Añade `&formato=csv` para descargar la misma selección como hoja de datos. Para probar en local, cambia el origen por `http://localhost:3000`.

| Recurso | Ruta |
| --- | --- |
| Registro en JSON | [`GET /api/casos`](https://filtraciones.ec/api/casos) |
| Descarga en CSV | [`GET /api/casos?formato=csv`](https://filtraciones.ec/api/casos?formato=csv) |
| Ficha con sus fuentes | [`GET /api/casos/registro-civil-2026`](https://filtraciones.ec/api/casos/registro-civil-2026) |
| Novedades y revisiones | [RSS](https://filtraciones.ec/feed.xml) · [RSS por versión](https://filtraciones.ec/feed.xml?cambios=1) |
| MCP de solo lectura | `POST /api/mcp` · [Configurar la herramienta `buscar_casos`](https://filtraciones.ec/conectar) |

Al analizar las cifras, ten en cuenta que `personasAfectadas.total` queda en `null` cuando no hay un total verificable de personas en Ecuador. Una fuente puede contar cuentas o registros sin identificar cuántas personas representan. Consulta `personasAfectadas.nota` para conocer el alcance.

El filtro histórico `estado=sin_confirmar` también incluye filtraciones en investigación. Para distinguirlas, combina `incidente` y `filtracion` como en el ejemplo. Hay más ejemplos en [API y formatos](https://filtraciones.ec/datos).

## Dónde trabajar

El sitio usa Astro con renderizado en servidor, React para la interacción en el navegador y PostgreSQL en Neon para la persistencia.

| Si quieres cambiar… | Empieza por… |
| --- | --- |
| Páginas, fichas y navegación | [src/pages](src/pages/) y [src/components](src/components/) |
| Filtros y exportación CSV | [lib/shared.mjs](lib/shared.mjs) |
| Guías de protección | [lib/guias.mjs](lib/guias.mjs) |
| API y validación | [src/pages/api](src/pages/api/) y [lib/validate.mjs](lib/validate.mjs) |
| Persistencia e historial | [lib/store.mjs](lib/store.mjs) y [schema.sql](schema.sql) |
| Monitor de fuentes | [lib/monitor.mjs](lib/monitor.mjs) y [lib/scan.mjs](lib/scan.mjs) |

## Pruebas

Antes de enviar cambios de código, ejecuta desde la raíz del proyecto

```sh
bun run test
bun run build
```

Si cambias las fichas iniciales, revisa los recuentos y casos esperados en [tests](tests/) y [qa](qa/).

<details>
<summary>Pruebas de persistencia, navegador y accesibilidad</summary>

Instala las dependencias adicionales y ejecuta las pruebas con PostgreSQL en memoria y fuentes simuladas.

```sh
(cd qa && bun install --no-save)
node qa/postgres.mjs
(cd qa && bunx playwright install chromium)
```

Con `bun run dev` activo y los datos iniciales, ejecuta en otra terminal

```sh
bun run qa/browser.cjs
```

La prueba usa `http://127.0.0.1:3000` por defecto. Puedes cambiar el destino con `URL` y la ruta del navegador con `CHROME_BIN`. Comprueba interacciones, tamaños de pantalla, accesibilidad, fichas, API y mapa del sitio.

Las tarjetas usan dos imágenes compartidas para los logos de entidades e incidentes. Si cambias [la lista de logos](lib/logos.mjs), su orden o alguno de los originales en [public/logos](public/logos/), ejecuta `bun run qa/logos.mjs` con Chromium instalado. Incluye los [archivos WebP regenerados](src/assets/) en el mismo cambio y verifica que cada fila de `/filtraciones` muestre la entidad correcta.

</details>

## Configuración opcional

<details>
<summary>Habilitar el editor, los aportes y el monitor en local</summary>

Crea una base o rama de Neon exclusiva para desarrollo. Copia la plantilla y genera dos secretos distintos, uno para cada servicio.

```sh
cp .env.example .env.local
openssl rand -hex 32
openssl rand -hex 32
```

Completa `.env.local` y mantén los secretos fuera del repositorio.

| Variable | Valor |
| --- | --- |
| `DATABASE_URL` | Cadena de conexión de la base de desarrollo |
| `EDITOR_KEY` | Primer secreto, para el [editor local](http://localhost:3000/editor) |
| `CRON_SECRET` | Segundo secreto, para autenticar el proceso programado |
| `SITE_URL` | `http://localhost:3000` |
| `PUSH_KEYS` | Opcional. Añade esta variable con el JSON de `web-push.generateVAPIDKeys()` para habilitar avisos del navegador. Conserva el mismo par entre despliegues. |

Inicializa la base y vuelve a iniciar el servidor.

```sh
node --env-file=.env.local scripts/init.mjs
bun run dev
```

El [inicializador](scripts/init.mjs) crea las tablas y el disparador de historial. Solo inserta fichas que faltan. Comprueba que [la API de salud local](http://localhost:3000/api/salud) devuelva `ok: true` y `persistencia: true`.

</details>

<details>
<summary>Revisar aportes y publicar fichas</summary>

1. Abre `/editor` con tu `EDITOR_KEY`. En **Fuentes pendientes**, comprueba la fecha, el alcance y el contexto de la publicación original. Contrasta los anuncios con las respuestas oficiales.
2. Selecciona **Preparar ficha**. Conserva un identificador estable y enlaza cada hecho de la cronología con una fuente de la ficha.
3. Guarda como **Borrador privado** durante la revisión. Para publicar, selecciona **Pública**, guarda y confirma. Volver a borrador retira la ficha del registro.
4. Marca los aportes procesados como revisados y selecciona **Salir**.

Vercel puede reutilizar durante 60 segundos el HTML público sin parámetros. Las páginas filtradas, el editor y los contadores quedan fuera de esta caché.

El editor usa una clave compartida. La tabla `revisiones` conserva el historial y el número de versión evita sobrescribir cambios simultáneos. La API y el RSS pueden tardar unos minutos en actualizarse.

</details>

<details>
<summary>Desplegar una instancia propia en Vercel</summary>

Configura las variables de servidor e inicializa una base independiente. En producción se requiere `DATABASE_URL`. Revisa [astro.config.mjs](astro.config.mjs) antes de usar otro dominio, ya que fija `https://filtraciones.ec` cuando `VERCEL_ENV` vale `production`. Verifica los enlaces canónicos, `/api/salud`, `/sitemap.xml` y `/feed.xml` tras el despliegue.

[vercel.json](vercel.json) programa `GET /api/cron` a las 12:30 y 19:30 UTC (07:30 y 14:30 en Ecuador continental). El monitor solo propone fuentes. La [rutina editorial](EDITORIAL.md) puede publicar, corregir o retirar contenido de forma autónoma tras revisar las fuentes públicas. Puedes comprobar los canales sin guardar cambios con `node scripts/comprobar-fuentes.mjs`.

El proceso también agrupa los cambios publicados, procesa hasta 100 suscripciones por ejecución y elimina las caducadas. El resumen del monitor se guarda en `monitor_estado`.

</details>

## Google News y edición autónoma

El monitor de Vercel incluye búsquedas RSS sobre brechas, incidentes y rectificaciones en Ecuador. Consulta [la guía de operación](EDITORIAL.md) para interpretar la cobertura, instalar la bitácora y generar operaciones verificadas para el conector Neon. El monitor RSS no necesita la migración. La vía editorial del bot sí la requiere.

## Créditos y licencias

El código de Filtraciones EC se distribuye bajo la [licencia MIT](LICENSE).

La navegación, la portada, la huella y los estilos adaptan el trabajo de [midudev en brechas.es](https://github.com/midudev/brechas.es/tree/7a4daeb47cda37109e5d737d9a7017900a6ffb73), distribuido bajo [licencia MIT](public/brechas-LICENSE.txt). Brechas México también inspiró el proyecto.

RegistroSerif y RegistroSans se distribuyen bajo la [SIL Open Font License](public/fonts/OFL.txt). Los logotipos de Nestlé y Facebook proceden de brechas.es. Los demás iconos provienen de los sitios oficiales de las organizaciones y se usan para identificarlas. Cada ficha acredita sus fuentes.

### Incidentes y comentarios

Entra en `/admin` o `/editor` con la misma clave de edición. En **Fuentes**, elige **Preparar incidente** para reutilizar un enlace. En **Incidentes** puedes guardar un borrador, publicarlo o volver a ocultarlo. Los avisos breves se guardan en la tabla `incidentes`. Si se publica una ficha con el mismo identificador, el aviso breve deja de aparecer por separado.

Los visitantes comentan con un alias, sin cuenta. Los mensajes sospechosos quedan pendientes. Durante 24 horas se impide repetir el mismo texto en una ficha, incluso con otro alias. En **Comentarios** puedes ocultar, restaurar o eliminar un mensaje. El sitio muestra los 50 mensajes públicos más recientes de cada ficha o incidente. El límite de envíos se comparte con los aportes ciudadanos.

Configura `TURNSTILE_SITE_KEY` y `TURNSTILE_SECRET_KEY` en el servidor para el dominio de `SITE_URL` con el widget de Cloudflare Turnstile. Solo la clave pública llega al navegador. Si faltan ambas claves, todos los mensajes pasan a revisión. Si solo hay una clave o falla la validación, se bloquea el envío.

La tarea de T3 de las 08:00 de Ecuador continental usa `bun scripts/revisar-x.mjs`. El script consulta publicaciones y respuestas públicas de las últimas 48 horas mediante Nitter. Emite propuestas de SQL con enlaces de X y el estado de cada consulta. La tarea verifica estas propuestas y usa Neon para registrar enlaces únicos en **Fuentes** y la cobertura en **Monitor**. No publica avisos. El proceso requiere que el entorno de T3 pueda ejecutar la tarea y tenga acceso a Neon. El monitor web de Vercel se ejecuta por separado.
