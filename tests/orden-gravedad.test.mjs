import test from "node:test";
import assert from "node:assert/strict";
import { filtrar } from "../lib/shared.mjs";

test("El orden por gravedad mantiene los avisos recientes primero en cada nivel y los no evaluados al final", () => {
  const filas = ["alto", null, "critico", "bajo", "muy alto", "medio", "alto"].map(
    (riesgo, i) => ({
      id: i,
      riesgo,
      fecha: "2026-12-0" + (i + 1),
      incidente: {},
      datos: [],
    }),
  );
  const ids = (orden) => filtrar(filas, { orden }).map((c) => c.id);
  assert.deepEqual(ids("mayor"), [2, 4, 6, 0, 5, 3, 1]);
  assert.deepEqual(ids("menor"), [3, 5, 6, 0, 4, 2, 1]);
});
