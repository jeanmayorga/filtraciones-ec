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
  assert.equal(grupos.flatMap((g) => g.avisos).length, 2);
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
