import test from "node:test";
import assert from "node:assert/strict";
import { esIncidente, casos, fichas } from "../lib/store.mjs";
import { ficha } from "../lib/validate.mjs";

test("Las alertas de seguridad conservan su ficha sin sumarse a las filtraciones", async () => {
  const todas = await fichas();
  const registro = await casos();
  const postal = todas.find((c) => c.id === "codigo-postal-2026");
  ficha.parse(postal);
  assert.ok(esIncidente(postal));
  assert.ok(!registro.some((c) => c.id === postal.id));
  assert.ok(registro.some((c) => c.id === "registro-civil-diciembre-2026"));
  assert.ok(!esIncidente({ ...postal, filtracion: "documentada" }));
});

test("El filtro de seguridad separa los avisos y exporta enlaces válidos", async () => {
  const { GET } = await import("../src/pages/api/casos.js");
  const consulta = (params) =>
    GET({
      request: new Request(
        "https://filtraciones.ec/api/casos?categoria=incidente" + params,
      ),
    });
  const { casos: avisos } = await (await consulta("")).json();
  assert.equal(avisos.length, 17);
  const { GET: sitemap } = await import("../src/pages/sitemap.xml.js");
  const xml = await (await sitemap()).text();
  for (const aviso of avisos) {
    assert.equal(aviso.href, "/incidente/" + aviso.id);
    assert.equal(xml.split(aviso.href + "</loc>").length, 2);
  }
  assert.equal(new Set(avisos.map((a) => a.id)).size, avisos.length);
  assert.ok(avisos.every((a) => a.categoria === "incidente"));
  assert.equal(
    (await (await consulta("&q=codigo&riesgo=alto")).json()).total,
    1,
  );
  const csv = await (await consulta("&formato=csv&q=otavalo")).text();
  assert.match(csv, /Alerta sin verificar/);
  assert.match(csv, /incidente\/otavalo-2026/);
  assert.doesNotMatch(csv, /DATA593/);
});

test("La portada incluye hoy y los 29 días anteriores, sin avisos futuros", async () => {
  const { incidentesRecientes } = await import("../lib/avisos.mjs");
  const avisos = ["2026-12-01", "2026-12-02", "2027-01-01", "2026-12-31"].map(
    (fecha) => ({ fecha }),
  );
  assert.deepEqual(incidentesRecientes(avisos, "2026-12-31", 30), [
    avisos[3],
    avisos[1],
  ]);
  assert.deepEqual(incidentesRecientes(avisos, "2027-02-01", 30), []);
});

test("Machala conserva la alerta y las gestiones sin computarse como filtración", async () => {
  const { fichaPublica, detalleFicha } = await import("../lib/store.mjs");
  const { fichaEditorial } = await import("../lib/editorial.mjs");
  const id = "banco-de-machala-2026";
  const c = await fichaPublica(id);
  assert.deepEqual((await detalleFicha(id)).ficha, c);
  assert.equal(c.revision, "2026-12-31");
  const respuestas = c.gestiones.filter(g => g.respuesta);
  assert.deepEqual(respuestas.map(g => g.entidad), ["SPDP"]);
  assert.equal(respuestas[0].estado, "Respuesta recibida");
  assert.equal(respuestas[0].respuesta.parrafos.at(-1), "SPDP");
  assert.doesNotMatch(respuestas[0].respuesta.parrafos.join(" "), /Mensaje original|@/);
  assert.equal(c.riesgo, null);
  assert.equal(c.grupo, "revision");
  assert.equal(c.cronologia[0].fecha, "2026-05-02");
  assert.equal(c.fuentes.length, 7);
  assert.equal(c.gestiones.length, 3);
  assert.deepEqual(fichaEditorial(c), c);
  assert.ok((await casos()).every((row) => row.filtracion !== "sin_confirmar"));
  const { GET } = await import("../src/pages/api/casos.js");
  const query = async (suffix) => GET({
    request: new Request("https://filtraciones.ec/api/casos?q=Banco+de+Machala" + suffix),
  });
  assert.equal((await (await query("")).json()).total, 0);
  const csv = await (await query("&categoria=incidente&formato=csv")).text();
  assert.match(csv, /Alerta sin verificar/);
  assert.match(csv, /No determinada/);
  assert.doesNotMatch(csv, /Acceso a sistemas del banco|Media/);
});

test("DATA593 conserva la clasificación de servicio en ficha, registro y CSV", async () => {
  const { avisoPublico, incidentesRegistro } = await import("../lib/avisos.mjs");
  const { etiquetaIncidente, csv } = await import("../lib/shared.mjs");
  const aviso = await avisoPublico("data593-2026");
  const registro = (await incidentesRegistro(await fichas())).find(a => a.id === aviso.id);
  assert.equal(aviso.titular, "Demoras al completar el registro en DATA593");
  assert.equal(registro.titulo, aviso.titular);
  assert.equal(etiquetaIncidente(aviso), "Incidente de servicio");
  assert.equal(etiquetaIncidente(registro), "Incidente de servicio");
  assert.match(csv([registro], "incidente"), /Incidente de servicio/);
  const cambio = { ...aviso, titular: "Nueva actualización", texto: "Información actualizada." };
  assert.deepEqual(await avisoPublico(aviso.id, async () => [{ aviso: cambio }]), cambio);
  assert.equal(await avisoPublico("inexistente", async () => []), undefined);
});
