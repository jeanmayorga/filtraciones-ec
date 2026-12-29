import test from "node:test";
import assert from "node:assert/strict";
import items from "../data.json" with { type: "json" };
import { filtrar, csv, doc } from "../lib/shared.mjs";
import { ficha, fuentePublica } from "../lib/validate.mjs";
import { auth, read } from "../lib/server.mjs";
import { procesar, canales } from "../lib/monitor.mjs";
test("Fuentes, cronologías y estados de las fichas iniciales", () => {
  assert.equal(new Set(items.map((c) => c.id)).size, items.length);
  for (const c of items) {
    ficha.parse(c);
    assert.ok(c.fuentes.length >= 1);
    if (c.fuentes.length === 1)
      assert.ok(!doc(c) && /solo se (identificó|localizó)/i.test(c.alcance));
    assert.equal(c.cronologia.length > 0, true);
    assert.ok(
      c.cronologia.every(
        (e, i) =>
          e.fecha <= c.revision && (!i || e.fecha >= c.cronologia[i - 1].fecha),
      ),
    );
  }
  assert.equal(items.filter(doc).length, 8);
  assert.equal(items.filter((c) => c.estado === "aclaracion").length, 4);
  assert.equal(items.filter((c) => c.estado === "sin_confirmar").length, 14);
  assert.equal(ficha.safeParse({ ...items[0], riesgo: "" }).success, false);
  assert.equal(ficha.safeParse({ ...items[0], fuentes: [] }).success, false);
});
test("Búsqueda sin tildes y filtros compuestos", () => {
  assert.equal(
    filtrar(items, { q: "CEDULA", estado: "documentada", anio: "2019" })[0]
      .nombre,
    "Novaestrat",
  );
  assert.equal(
    filtrar(items, { anio: "2026", estado: "sin_confirmar" }).length,
    11,
  );
  assert.equal(filtrar(items, { q: "placas", riesgo: "alto" }).length, 1);
  assert.equal(filtrar(items, { orden: "anterior" })[0].nombre, "Novaestrat");
  assert.equal(filtrar(items, { q: "NESTLE" })[0].nombre, "Nestlé Ecuador");
  assert.equal(
    filtrar(items, { q: "Registro Civil", estado: "sin_confirmar" }).length,
    2,
  );
  assert.ok(csv([{ ...items[2], nombre: "=2+2" }]).includes("'=2+2"));
});
test("Aportes limitados a enlaces públicos sin parámetros ni archivos de datos", () => {
  for (const url of [
    "http://www.primicias.ec/nota",
    "https://a.gob.ec/1234567890",
    "https://primicias.ec@invalid.org/articulo",
    "https://primicias.ec/archivo.csv",
    "https://primicias.ec/nota?foo=pie",
    "https://primicias.ec.example.org/nota",
    "https://primicias.ec/nota#datos",
    "https://primicias.ec/%40x",
  ])
    assert.equal(fuentePublica(url), null);
  assert.ok(fuentePublica("https://www.primicias.ec/nota"));
});
test("Monitor de titulares descarta enlaces ajenos y duplicados", () => {
  const html =
    '<h3><a href="/sociedad/una-noticia-sobre-filtraciones?x=12">Filtración de datos</a></h3>';
  const r = procesar(
    html +
      html +
      '<h2><a href="https://invalido.org/nota">datos personales</a></h2>',
    canales[0],
  );
  assert.deepEqual(r, [
    "https://www.primicias.ec/sociedad/una-noticia-sobre-filtraciones",
  ]);
  assert.deepEqual(
    procesar(
      "<rss><channel><item><title>Datos personales</title><link>https://www.elcomercio.com/noticias/datos-publicacion/</link></item></channel></rss>",
      canales[3],
    ),
    ["https://www.elcomercio.com/noticias/datos-publicacion/"],
  );
});
test("Validación de acceso y tamaño de la solicitud", async () => {
  const key = "test".repeat(10);
  const req = new Request("https://ejemplo.org", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + key,
    },
    body: JSON.stringify({ a: 1 }),
  });
  assert.ok(auth(req, key));
  assert.ok(!auth(req, undefined));
  assert.ok(!auth(req, key + "x"));
  assert.equal(await read(req.clone(), 2), null);
  assert.deepEqual(await read(req), { a: 1 });
});
test("Origen del formulario y validación del identificador de corrección", async () => {
  const { POST } = await import("../src/pages/api/reportes.js");
  const make = (origin, caso) =>
    new Request("https://filtraciones-ec.vercel.app/api/reportes", {
      method: "POST",
      headers: { "content-type": "application/json", origin },
      body: JSON.stringify({ url: "https://www.primicias.ec/nota", caso }),
    });
  assert.equal(await read(make("https://example.org", "")), null);
  assert.equal(
    (await POST({ request: make("https://filtraciones-ec.vercel.app", false) }))
      .status,
    400,
  );
  assert.equal(
    (
      await POST({
        request: make("https://filtraciones-ec.vercel.app", "ruta/no-valida"),
      })
    ).status,
    400,
  );
});
test("El monitor identifica avisos institucionales, excluye trámites y enlaces repetidos", async () => {
  const { relevante, clave, titulares } = await import("../lib/monitor.mjs");
  for (const t of [
    "El Registro Civil anunció un ataque cibernético",
    "Incidente Ciberseguridad",
    "IESS alerta por entrega de información confidencial a terceros",
    "Se investigan filtraciones de datos",
  ])
    assert.ok(relevante(t), t);
  for (const t of [
    "Política de protección de datos personales",
    "Agilizan la entrega de cédulas en Galápagos",
    "Filtraciones de agua en la escuela",
    "Sorteo de lotería nacional",
  ])
    assert.equal(relevante(t), false, t);
  assert.equal(
    clave("https://www.primicias.ec/amp/noticias/datos"),
    clave("https://primicias.ec/noticias/datos/?x=1"),
  );
  const fetchReal = global.fetch;
  try {
    let n = 0;
    global.fetch = async () => {
      n++;
      return Response.redirect("https://otro.example.com/nota", 301);
    };
    await assert.rejects(titulares(canales[0]), /Redirección externa/);
    assert.equal(n, 1);
    global.fetch = async (url) =>
      url.includes("www.")
        ? Response.redirect(url.replace("www.", ""), 302)
        : new Response(
            '<main><a href="/noticias/alerta-por-fuga-de-datos/">Aviso</a></main>',
          );
    assert.equal((await titulares(canales[0])).length, 1);
  } finally {
    global.fetch = fetchReal;
  }
});
test("Incidentes, filtraciones y población tienen estados independientes", () => {
  const dec = items.find((c) => c.id === "registro-civil-diciembre-2026");
  const cnt = items.find((c) => c.id === "cnt-2021");
  assert.equal(dec.riesgo, "critico");
  assert.deepEqual(
    filtrar(items, { riesgo: "critico", filtracion: "en_investigacion" }),
    [dec],
  );
  assert.match(csv([dec]), /Crítica/);
  assert.equal(ficha.safeParse({ ...dec, motivoGravedad: "" }).success, false);
  assert.equal(ficha.safeParse({ ...dec, riesgo: "inventado" }).success, false);
  assert.equal(dec.incidente.estado, "confirmado");
  assert.equal(dec.filtracion, "en_investigacion");
  assert.equal(dec.personasAfectadas.total, null);
  assert.equal(cnt.incidente.estado, "confirmado");
  assert.equal(cnt.filtracion, "descartada_por_entidad");
  assert.equal(filtrar(items, { incidente: "confirmado" }).length, 13);
  assert.equal(filtrar(items, { filtracion: "sin_confirmar" }).length, 13);
  assert.deepEqual(
    filtrar(items, { incidente: "confirmado", filtracion: "en_investigacion" }),
    [dec],
  );
  assert.equal(filtrar(items, { estado: "sin_confirmar" }).length, 14);
  assert.equal(
    filtrar(items, { incidente: "sin_confirmar", filtracion: "documentada" })
      .length,
    0,
  );
  for (const c of items) {
    assert.equal(c.personasAfectadas.total, null);
    assert.equal(
      ficha.safeParse({ ...c, incidente: undefined }).success,
      false,
    );
    assert.equal(ficha.safeParse({ ...c, filtracion: "foo" }).success, false);
    assert.equal(
      ficha.safeParse({
        ...c,
        personasAfectadas: { ...c.personasAfectadas, total: 0 },
      }).success,
      false,
    );
    assert.equal(
      ficha.safeParse({
        ...c,
        personasAfectadas: { ...c.personasAfectadas, total: 5 },
      }).success,
      doc(c),
    );
  }
  assert.equal(
    ficha.safeParse({ ...dec, estado: "documentada", riesgo: "alto" }).success,
    false,
  );
  const file = csv([dec, cnt]);
  assert.match(
    file,
    /Ciberataque","Confirmado","En investigación","Por determinar",""/,
  );
  assert.match(file, /Descartada por la entidad/);
});
test("Cada análisis cita fuentes de su ficha y conserva referencias válidas", () => {
  for (const c of items) {
    assert.ok(c.analisis.length >= 3, c.id);
    const parsed = ficha.parse(c);
    assert.deepEqual(parsed.analisis, c.analisis);
    assert.equal(
      new Set(c.analisis.map((a) => a.titulo)).size,
      c.analisis.length,
    );
    assert.ok(Buffer.byteLength(JSON.stringify(c)) < 47000);
  }
  for (const referencias of [
    [],
    ["https://example.com/ausente"],
    Array(2).fill(items[0].fuentes[0].url),
  ]) {
    assert.equal(
      ficha.safeParse({
        ...items[0],
        analisis: [{ ...items[0].analisis[0], referencias }],
      }).success,
      false,
    );
  }
});
test("La portada separa la investigación activa de la gravedad", async () => {
  const { abierto, etiqueta, entidadSlug } = await import("../lib/shared.mjs");
  assert.deepEqual(
    items.filter((c) => abierto(c) && c.riesgo === "critico").map((c) => c.id),
    ["registro-civil-diciembre-2026"],
  );
  assert.equal(etiqueta(items[1], items[1].fecha), "Nuevo");
  assert.equal(etiqueta(items[1], "2026-12-22"), "");
  assert.equal(
    entidadSlug("Agencia Nacional de Tránsito (ANT)"),
    "agencia-nacional-de-transito-ant",
  );
});
test("La API responde 503 y el MCP un error JSON-RPC cuando la base no está disponible", async () => {
  const { GET: lista } = await import("../src/pages/api/casos.js");
  const { GET: detalle } = await import("../src/pages/api/casos/[id].js");
  const { POST: mcp } = await import("../src/pages/api/mcp.js");
  const old = process.env.DATABASE_URL;
  const fetchReal = global.fetch;
  try {
    process.env.DATABASE_URL = "postgresql://u:p@db.invalid/x";
    global.fetch = async () => {
      throw Error("sin conexión");
    };
    for (const r of [
      await lista({ request: new Request("https://ejemplo.org/api/casos") }),
      await lista({
        request: new Request("https://ejemplo.org/api/casos?formato=csv"),
      }),
      await detalle({ params: { id: "cnt-2021" } }),
    ]) {
      assert.equal(r.status, 503);
      assert.equal(r.headers.get("cache-control"), "no-store");
      assert.equal(r.headers.get("access-control-allow-origin"), "*");
      assert.ok((await r.json()).error);
    }
    const r = await mcp({
      request: new Request("https://ejemplo.org/api/mcp", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 7,
          method: "tools/call",
          params: { name: "buscar_casos" },
        }),
      }),
    });
    assert.equal(r.status, 200);
    const { id, error } = await r.json();
    assert.equal(id, 7);
    assert.equal(error.code, -32603);
  } finally {
    global.fetch = fetchReal;
    if (old === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = old;
  }
});
test("Las suscripciones admiten solo destinos de proveedores push", async () => {
  const { validSubscription } = await import("../lib/push.mjs");
  const keys = { auth: "A".repeat(22), p256dh: "B".repeat(87) };
  assert.equal(
    validSubscription({
      endpoint: "https://fcm.googleapis.com/fcm/send/example",
      keys,
    }),
    true,
  );
  for (const endpoint of [
    "https://example.org/fcm/send/example",
    "https://fcm.googleapis.com.example.org/messages",
    "http://fcm.googleapis.com/fcm/send/example",
  ])
    assert.equal(validSubscription({ endpoint, keys }), false);
});
test("El contador solo admite páginas firmadas, categorías conocidas y orígenes propios", async () => {
  const { sello, validaVista, origenPermitido } =
    await import("../lib/vistas.mjs");
  const old = process.env.CRON_SECRET;
  try {
    process.env.CRON_SECRET = "test".repeat(12);
    const data = {
      pagina: "/casos/ejemplo",
      sello: sello("/casos/ejemplo"),
      origen: "directo",
    };
    assert.ok(validaVista(data));
    assert.equal(sello("/editor"), null);
    assert.equal(sello("/?q=privado"), null);
    assert.equal(validaVista({ ...data, sello: sello(data.pagina, 0) }), false);
    assert.equal(validaVista({ ...data, pagina: "/" }), false);
    assert.equal(validaVista({ ...data, origen: "otro.test" }), false);
    assert.equal(
      origenPermitido(
        new Request("https://filtraciones.ec/api/vista", {
          headers: { origin: "https://otro.test" },
        }),
      ),
      false,
    );
  } finally {
    if (old === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = old;
  }
});
test("El MCP responde 405 a GET y DELETE porque no ofrece SSE ni sesiones", async () => {
  const { GET, DELETE } = await import("../src/pages/api/mcp.js");
  for (const metodo of [GET, DELETE]) {
    const r = metodo();
    assert.equal(r.status, 405);
    assert.equal(r.headers.get("allow"), "POST");
  }
});
