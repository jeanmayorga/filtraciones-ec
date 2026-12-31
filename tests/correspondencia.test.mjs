import test from "node:test";
import assert from "node:assert/strict";
import { consulta, filtrarArchivo } from "../lib/correspondencia.mjs";
import { archivo, correosFicha, proyectar } from "../lib/archivo.mjs";
import { prepararCorrespondencia } from "../lib/operaciones-correspondencia.mjs";
import inicial from "../lib/correspondencia-inicial.json" with { type: "json" };
import { GET } from "../src/pages/api/casos/[id].js";

const c = inicial[0];
const entrada = { accion: "alta", version: 0, revisada: true, documento: c };
const neutra = { fecha: c.fecha, autorizada: false };
test("Solo texto público, sin campos libres, contactos, adjuntos ni citas", () => {
  assert.equal(prepararCorrespondencia(entrada).length, 1);
  for (const cambio of [
    { revisada: false },
    { version: 1 },
    { extra: true },
    { motivo: "libre" },
  ])
    assert.throws(() => prepararCorrespondencia({ ...entrada, ...cambio }));
  for (const cambio of [
    { html: "" },
    { adjuntos: [] },
    { remitente: "" },
    { asunto: "Mensaje original" },
    { texto: "<em>Consulta institucional</em>" },
    { texto: "Consulta institucional\n> Consulta" },
    { texto: "Consulta institucional @ contacto" },
    { texto: "Consulta con 0000000000" },
    { texto: "Consulta con 02 02 02 02" },
    { texto: "Consulta institucional\u200b" },
    { texto: "Consulta de Xxxxx Yyyyy" },
    { texto: "Consulta de X. Y." },
    { texto: "Consulta de ＸＹＺ" },
    { texto: "Consulta de acceso. informe.invalid" },
    { texto: "Consulta de acceso https://example.invalid" },
    { entidad: "Xxxxx Yyyyy" },
    { estado: "confirmado" },
    { fecha: "9999-12-31" },
    { respuestas: [{ ...neutra, texto: c.texto }] },
    { respuestas: [{ ...neutra, asunto: c.asunto }] },
    { respuestas: [{ ...neutra, fecha: "2020-01-01" }] },
    { estado: "rebotado", respuestas: [neutra] },
    { respuestas: [{ ...neutra, autorizada: true }] },
    { fichas: [] },
    { general: true },
    { tipos: { otro: "aviso" } },
    { tipos: { [c.fichas[0]]: "desconocido" } },
    { fichas: ["registro", "registro"] },
    { fichas: ["otro", "registro"] },
    { extractos: { otro: c.texto } },
  ]) {
    const documento = { ...c, ...cambio };
    assert.equal(consulta.safeParse(documento).success, false);
    assert.throws(() => prepararCorrespondencia({ ...entrada, documento }));
    assert.deepEqual(proyectar([{ documento, id: c.id, enlaces: [] }]), []);
  }
  assert.ok(consulta.safeParse({ ...c, respuestas: [neutra] }).success);
});
test("Un envío conjunto aparece una vez y se lee por tema en su ficha", async () => {
  const lista = await archivo(null);
  assert.equal(lista.length, 17);
  assert.equal(lista.filter((x) => x.estado === "entregado").length, 15);
  assert.equal(lista.filter((x) => x.respuestas).length, 1);
  assert.equal(lista.filter((x) => x.general).length, 1);
  assert.equal(lista.filter((x) => x.omision === "identidad").length, 3);
  const ids = new Set(lista.flatMap((x) => x.fichas.map((f) => f.id)));
  assert.equal(ids.size, 19);
  for (const id of ids) {
    const lecturas = await correosFicha(id, null);
    assert.ok(lecturas.length);
    for (const m of lecturas) {
      assert.deepEqual(
        m.fichas.map((f) => f.id),
        [id],
      );
      assert.ok(!("extractos" in m));
    }
  }
  assert.deepEqual(
    (await correosFicha("banco-de-machala-2026", null)).map((x) => x.id),
    [1, 2, 3, 4],
  );
  assert.deepEqual(await correosFicha("no-visible", null), []);
  assert.doesNotMatch(
    (await correosFicha("ant-2026", null))[0].texto,
    /Pastaza|Ambato|Agraria/,
  );
  for (const q of [
    "consulta=9999",
    "consulta=",
    "consulta=7&ficha=otro",
    "ficha=no-visible",
    "estado=otro",
  ])
    assert.deepEqual(filtrarArchivo(lista, new URLSearchParams(q)), []);
});
test("Fallo cerrado ante fichas retiradas, respuestas no autorizadas y errores de Neon", async () => {
  const documento = inicial[6];
  const enlaces = documento.fichas.map((id) => ({
    id,
    tipo: "ficha",
    nombre: "Institución",
    incidente: true,
    fecha: c.fecha,
  }));
  const row = { id: documento.id, documento, enlaces };
  assert.equal(proyectar([row]).length, 1);
  assert.deepEqual(
    proyectar([
      { ...row, enlaces: enlaces.map((e) => ({ ...e, tipo: "aviso" })) },
    ]),
    [],
  );
  assert.deepEqual(proyectar([{ ...row, enlaces: enlaces.slice(1) }]), []);
  assert.deepEqual(
    proyectar([
      {
        ...row,
        documento: {
          ...documento,
          respuestas: [{ ...neutra, fecha: documento.fecha, texto: c.texto }],
        },
      },
    ]),
    [],
  );
  assert.equal(
    await archivo(async () => {
      throw Error();
    }),
    null,
  );
  const detalle = await GET({ params: { id: c.fichas[0] } });
  assert.equal(detalle.status, 200);
  const ficha = await detalle.json();
  assert.ok(!("gestiones" in ficha));
  assert.ok(!JSON.stringify(ficha).includes(c.texto));
});
