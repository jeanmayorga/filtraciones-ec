import test from "node:test";
import assert from "node:assert/strict";
import { leerNoticias, noticias, consultarNoticias } from "../lib/noticias.mjs";
import { consultar } from "../lib/monitor.mjs";
import { enlace } from "../lib/validate.mjs";

const hoy = Date.parse("2026-12-30T15:00:00Z");
const url = "https://news.google.com/rss/articles/CBMigAH987654321";
const titulo = "Ecuador desmiente filtración de datos";
const item = (
  link = url,
  title = titulo,
  fecha = hoy,
) => `<item><title><![CDATA[${title}]]></title>
<link>${link}</link><pubDate>${new Date(fecha).toUTCString()}</pubDate>
<source url="https://medio.ec">Medio</source></item>`;
const rss = (x) => "<rss><channel>" + x + "</channel></rss>";
test("RSS de Ecuador exige tema, fecha reciente, enlace y origen válidos", () => {
  const entradas = [
    item(),
    item(url + "?oc=5"),
    item(url + "a", "Quito registra filtraciones de agua"),
    item(url + "b", "Ciberataque en Colombia"),
    item(url + "c", titulo, hoy - 8 * 86400000),
    item(url + "d", titulo, hoy + 10000),
    item("https://news.google.com.ejemplo.org/rss/articles/CBMigAH987654321"),
    item(url + "?url=otra"),
    item(url + "e").replace("https://medio.ec", "javascript:1"),
    item(url + "f").replace(new Date(hoy).toUTCString(), "ayer"),
  ];
  const r = leerNoticias(rss(entradas.join("")), hoy);
  assert.equal(r.leidos, entradas.length);
  assert.deepEqual(r.candidatos, [
    { url, medio: "medio.ec", fecha: new Date(hoy).toUTCString() },
  ]);
  assert.equal(enlace(url), null);
  assert.equal(
    leerNoticias(
      rss(Array.from({ length: 20 }, (_, i) => item(url + i)).join("")),
      hoy,
    ).candidatos.length,
    15,
  );
  assert.equal(leerNoticias(rss("")).leidos, 0);
});
test("XML inválido, DTD, anidado y exceso de elementos se rechazan", () => {
  for (const s of [
    "<html/>",
    "<rss>",
    '<!DOCTYPE rss [<!ENTITY x SYSTEM "file:///etc/passwd">]>' + rss(""),
    rss(item().replace("<title>", "<title><b>")),
    rss(item().repeat(151)),
  ])
    assert.throws(() => leerNoticias(s, hoy), /RSS inválido/);
});
test("Reintento acotado, bloqueo de redirecciones, deduplicación y cobertura parcial", async () => {
  const real = global.fetch;
  try {
    const intentos = new Map();
    global.fetch = async (u, opts) => {
      if (!noticias.some(([, v]) => v === u)) throw Error("indisponible");
      assert.equal(opts.redirect, "error");
      intentos.set(u, (intentos.get(u) ?? 0) + 1);
      if (u === noticias[2][1]) throw Error("privado");
      if (intentos.get(u) === 1) return new Response(null, { status: 503 });
      return new Response(rss(item(url, titulo, Date.now())));
    };
    const r = await consultar();
    assert.deepEqual([...intentos.values()], [2, 2, 2]);
    assert.equal(r.links.length, 1);
    assert.match(r.propuestas[0].origen, /Google News · Brechas · medio.ec/);
    assert.equal(r.fuentes.at(-1).motivo, "Sin respuesta");
    assert.equal(r.fuentes.at(-2).intentos, 2);
    await assert.rejects(
      consultarNoticias("https://localhost/"),
      /desconocido/,
    );
    global.fetch = async () => new Response("X".repeat(1000001));
    await assert.rejects(consultarNoticias(noticias[0][1]), /demasiado grande/);
    global.fetch = async () => Response.redirect("https://example.org/", 302);
    await assert.rejects(consultarNoticias(noticias[0][1]), /HTTP 302/);
  } finally {
    global.fetch = real;
  }
});
