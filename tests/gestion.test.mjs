import test from "node:test";
import assert from "node:assert/strict";
import { avisoSchema, comentarioSchema } from "../lib/gestion.mjs";
import { gruposIncidentes } from "../lib/avisos.mjs";
import iniciales from "../lib/avisos-iniciales.json" with { type: "json" };

test("Los avisos usan fuentes HTTPS y se retiran al publicar una ficha", async () => {
  for (const aviso of iniciales) avisoSchema.parse(aviso);
  assert.ok(
    !avisoSchema.safeParse({
      ...iniciales[0],
      fuentes: [{ medio: "Test", url: "javascript:alert(1)" }],
    }).success,
  );
  const grupos = await gruposIncidentes([{ id: iniciales[0].id }], async () =>
    iniciales.map((aviso) => ({ aviso })),
  );
  assert.equal(grupos.flatMap((g) => g.avisos).length, iniciales.length - 1);
});
test("Los comentarios admiten alias y rechazan enlaces y datos de contacto", () => {
  const c = {
    alias: "Persona",
    incidente: "prueba",
    texto: "Ya funciona de nuevo.",
  };
  assert.ok(comentarioSchema.safeParse(c).success);
  for (const texto of [
    "https://example.org",
    "098 765 4321",
    "x@example.com",
    " ",
  ])
    assert.ok(!comentarioSchema.safeParse({ ...c, texto }).success);
});

test("Los comentarios están disponibles en fichas y avisos públicos", async (t) => {
  if (process.env.DATABASE_URL) return t.skip("Usa el catálogo local");
  const { GET } = await import("../src/pages/api/comentarios.js");
  for (const [id, status] of [
    ["registro-civil-diciembre-2026", 200],
    ["codigo-postal-2026", 200],
    ["data593-2026", 200],
    ["no-existe", 404],
  ]) {
    const url = new URL("https://filtraciones.ec/api/comentarios?incidente=" + id);
    assert.equal((await GET({ url })).status, status, id);
  }
});
