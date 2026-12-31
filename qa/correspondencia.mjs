import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { archivo, correosFicha } from "../lib/archivo.mjs";
import { filtrarArchivo } from "../lib/correspondencia.mjs";
import { prepararCorrespondencia } from "../lib/operaciones-correspondencia.mjs";
import seed from "../data.json" with { type: "json" };
import incidentes from "../lib/incidentes.json" with { type: "json" };
import avisos from "../lib/avisos-iniciales.json" with { type: "json" };
import copias from "../lib/correspondencia-inicial.json" with { type: "json" };

const db = new PGlite();
const sql = (strings, ...args) =>
  db
    .query(
      strings.reduce((s, v, i) => s + "$" + i + v),
      args,
    )
    .then((r) => r.rows);
function generar(modo) {
  const r = Bun.spawnSync(["bun", "scripts/correspondencia.mjs", modo]);
  assert.equal(r.exitCode, 0);
  return JSON.parse(r.stdout.toString()).sql_statements;
}
async function ejecutar(sentencias) {
  return db.transaction(async (tx) => {
    let n = 0;
    for (const s of sentencias) n += (await tx.query(s)).rows.length;
    return n;
  });
}
const editar = (op) =>
  ejecutar(prepararCorrespondencia({ revisada: true, ...op }));
const directa = async (id) =>
  filtrarArchivo(
    await archivo(sql),
    new URLSearchParams({ consulta: String(id) }),
  );
try {
  await db.exec(readFileSync("schema.sql", "utf8"));
  assert.equal(await archivo(sql), null);
  await sql`insert into casos(id,ficha) select x->>'id',x from jsonb_array_elements(${JSON.stringify([...seed, ...incidentes])}::jsonb) x`;
  await sql`insert into incidentes(id,aviso,visible) select x->>'id',x,true from jsonb_array_elements(${JSON.stringify(avisos)}::jsonb) x`;
  const migrar = generar("--migracion"),
    cargar = generar("--inicial");
  await ejecutar(migrar);
  await ejecutar(migrar);
  // La misma URL corresponde a un aviso visible y a una ficha retirada.
  await sql`insert into casos(id,ficha,visible)
    select id,jsonb_build_object('id',id),false from incidentes
    where id in ('agrocalidad-2026','otavalo-2026')`;
  await sql`update incidentes set visible=false where id='agrocalidad-2026'`;
  await assert.rejects(ejecutar(cargar), /Carga de correspondencia incompleta/);
  assert.deepEqual(await archivo(sql), []);
  assert.deepEqual(await sql`select id from historial_correspondencia`, []);
  await sql`update incidentes set visible=true where id='agrocalidad-2026'`;
  assert.equal(await ejecutar(cargar), 17);
  assert.equal(await ejecutar(cargar), 0);
  assert.deepEqual(await archivo(sql), await archivo(null));
  for (const n of [12, 14]) {
    const { tipos, ...doc } = copias[n - 1];
    const [id] = doc.fichas;
    assert.equal(tipos[id], "aviso");
    assert.equal((await correosFicha(id, sql))[0].id, n);
    assert.equal(
      await editar({
        accion: "modificar",
        motivo: "correccion",
        version: 1,
        documento: doc,
      }),
      0,
    );
    // Una ficha visible tiene prioridad y no hereda la correspondencia del aviso.
    await sql`update casos set visible=true, ficha=ficha || '{"nombre":"Institución","fecha":"2026-12-31","filtracion":"sin_confirmar"}'::jsonb where id=${id}`;
    assert.deepEqual(await directa(n), []);
    assert.deepEqual(await correosFicha(id, sql), []);
    await sql`update casos set visible=false where id=${id}`;
    assert.equal((await directa(n)).length, 1);
    await sql`update incidentes set visible=false where id=${id}`;
    assert.deepEqual(await directa(n), []);
    assert.deepEqual(await correosFicha(id, sql), []);
    assert.equal((await archivo(sql)).length, 16);
    await sql`update incidentes set visible=true where id=${id}`;
  }
  const c = copias[6];
  assert.equal((await directa(c.id))[0].fichas.length, 6);
  assert.equal(
    await editar({ accion: "alta", version: 0, documento: { ...c, id: 30 } }),
    0,
  );
  await sql`update casos set visible=false where id=${c.fichas[1]}`;
  assert.deepEqual(await directa(c.id), []);
  assert.equal((await archivo(sql)).length, 16);
  assert.equal(
    await editar({
      accion: "modificar",
      motivo: "correccion",
      version: 1,
      documento: { ...c, texto: "Consulta de verificación." },
    }),
    0,
  );
  await sql`update casos set visible=true where id=${c.fichas[1]}`;
  await sql`update incidentes set visible=false where id='otavalo-2026'`;
  assert.deepEqual(await directa(14), []);
  const documento = {
    ...c,
    respuestas: [
      {
        fecha: c.fecha,
        autorizada: true,
        asunto: "Respuesta institucional",
        texto: "La investigación continúa abierta.",
        extractos: Object.fromEntries(
          c.fichas.map((id) => [id, "La investigación continúa abierta."]),
        ),
      },
    ],
  };
  const cambio = {
    accion: "modificar",
    motivo: "respuesta",
    version: 1,
    documento,
  };
  assert.equal(await editar(cambio), 1);
  assert.equal(await editar(cambio), 0);
  assert.equal(await editar({ ...cambio, version: 2 }), 0);
  assert.equal(
    (await directa(c.id))[0].respuestas[0].texto,
    documento.respuestas[0].texto,
  );
  assert.equal(
    await editar({
      accion: "retirar",
      motivo: "reserva",
      id: c.id,
      version: 2,
    }),
    1,
  );
  assert.equal(await ejecutar(cargar), 0);
  assert.deepEqual(await directa(c.id), []);
  const restaurar = {
    accion: "restaurar",
    version: 3,
    recuperar: 1,
    documento,
  };
  assert.equal(await editar(restaurar), 0);
  assert.equal(await editar({ ...restaurar, documento: c }), 1);
  assert.equal((await directa(c.id))[0].respuestas, undefined);
  assert.deepEqual(
    (
      await sql`select visible from historial_correspondencia where id=${c.id} order by version`
    ).map((r) => r.visible),
    [true, true, false, true],
  );
  await sql`update correspondencia set version=version+1, documento=documento || '{"extra":true}'::jsonb where id=${c.id}`;
  assert.deepEqual(await directa(c.id), []);
  console.log(
    "Correspondencia en PostgreSQL · migración, duplicados, visibilidad, historial y restauración OK",
  );
} finally {
  await db.close();
}
