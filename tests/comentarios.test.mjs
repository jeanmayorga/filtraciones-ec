import test from "node:test";
import assert from "node:assert/strict";
import { comentarioSchema } from "../lib/gestion.mjs";
import {
  estadoComentario,
  guardarComentario,
  verificarTurnstile,
} from "../lib/comentarios.mjs";
import { site } from "../lib/shared.mjs";

const ejemplo = {
  incidente: "ejemplo",
  alias: "Colibrí",
  texto: "Ya funciona. Me alegra.",
};

test("Rechaza datos de contacto, identificaciones y el campo trampa", () => {
  assert.ok(comentarioSchema.safeParse(ejemplo).success);
  for (const cambio of [
    { texto: "Mi número es ０９９ １２３ ４５６７" },
    { texto: "Cédula 123-456-7890" },
    { texto: "persona＠ejemplo.test" },
    { texto: "ejem\u200bplo.com" },
    { alias: "Prueba 123_4567" },
    { website: "llenado" },
    { texto: "\u0000" },
  ])
    assert.equal(
      comentarioSchema.safeParse({ ...ejemplo, ...cambio }).success,
      false,
    );
});

test("Solo se publica automáticamente un mensaje verificado sin señales de riesgo", () => {
  assert.equal(estadoComentario(ejemplo, false), "pendiente");
  assert.equal(estadoComentario(ejemplo, true), "aprobado");
  for (const texto of [
    "Descarga gratis",
    "Mi dirección es ...",
    "Visita ejemplo.test",
    "Habla por Telegram",
  ]) {
    assert.equal(estadoComentario({ ...ejemplo, texto }, true), "pendiente");
  }
});

test("Turnstile valida el dominio, la acción y el resultado del servidor", async () => {
  const ok = {
    success: true,
    hostname: new URL(site).hostname,
    action: "comentario",
  };
  const respuesta = (data) => async () => Response.json(data);
  assert.equal(await verificarTurnstile("", "prueba", respuesta(ok)), false);
  assert.equal(
    await verificarTurnstile("token", "prueba", respuesta(ok)),
    true,
  );
  for (const cambio of [
    { success: false },
    { hostname: "otro.invalid" },
    { action: "otra" },
  ]) {
    assert.equal(
      await verificarTurnstile(
        "token",
        "prueba",
        respuesta({ ...ok, ...cambio }),
      ),
      false,
    );
  }
  await assert.rejects(
    verificarTurnstile(
      "token",
      "prueba",
      async () => new Response(null, { status: 503 }),
    ),
  );
});

test("La reserva de duplicados ignora alias, mayúsculas y puntuación, y separa incidentes", async () => {
  const claves = new Set();
  const sql = async (_, clave) => {
    if (claves.has(clave)) return [];
    claves.add(clave);
    return [{ id: 1 }];
  };
  const enviar = (c) =>
    guardarComentario(
      sql,
      { ...ejemplo, ...c },
      "pendiente",
      "secreto de prueba",
    );
  assert.ok(await enviar({}));
  assert.equal(
    await enviar({ alias: "Otro", texto: "YA funciona   Me alegra!" }),
    undefined,
  );
  assert.ok(await enviar({ incidente: "otro" }));
});
