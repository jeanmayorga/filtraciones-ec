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
  assert.equal(avisos.length, 4);
  assert.ok(avisos.every((a) => a.categoria === "incidente"));
  assert.equal(
    (await (await consulta("&q=codigo&riesgo=alto")).json()).total,
    1,
  );
  const csv = await (await consulta("&formato=csv&q=otavalo")).text();
  assert.match(csv, /Incidente de seguridad/);
  assert.match(csv, /incidentes#otavalo-2026/);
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
