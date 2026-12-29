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
