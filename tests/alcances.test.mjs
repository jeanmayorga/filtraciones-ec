import test from "node:test";
import assert from "node:assert/strict";
import { alcanceFicha, avisosBreves } from "../lib/alcances.mjs";
import avisos from "../lib/avisos-iniciales.json" with { type: "json" };
import incidentes from "../lib/incidentes.json" with { type: "json" };

const saludsa = {
  id: "saludsa-diciembre-2026",
  revision: "2026-12-28",
  fuentes: [{ medio: "Saludsa", url: "https://example.org/aviso" }],
  detalle: "Contratos y datos de pago",
  alcance: "Registros y archivos",
  personasAfectadas: { total: null, nota: "Total sin precisar." },
};

test("El desglose conserva las unidades y vincula la fuente de la ficha", () => {
  const { filas, fuente } = alcanceFicha(saludsa);
  assert.match(filas[0][1], /182[.]000 registros/);
  assert.match(filas[1][1], /225[.]000 archivos/);
  assert.equal(fuente.medio, "Saludsa");
  assert.ok(saludsa.fuentes.includes(fuente));
  assert.match(filas.at(-1)[1], /sin precisar/);
});

test("Una nueva revisión o la retirada de la fuente invalida las cifras anteriores", () => {
  for (const cambio of [{ revision: "2027-01-01" }, { fuentes: [] }]) {
    const ficha = { ...saludsa, ...cambio, alcance: "Revisión nueva." };
    const { filas, fuente } = alcanceFicha(ficha);
    assert.equal(filas[0][1], ficha.alcance);
    assert.ok(!fuente);
  }
});

test("Los avisos breves distinguen los datos del impacto del incidente", () => {
  for (const { id } of [...avisos, ...incidentes]) {
    assert.ok(avisosBreves[id].length >= 2);
    assert.ok(avisosBreves[id].some(([titulo]) => titulo.startsWith("Datos")));
  }
});
