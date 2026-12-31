import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { preparar } from "../lib/operaciones.mjs";
import { scan } from "../lib/scan.mjs";
import seed from "../data.json" with { type: "json" };
import avisos from "../lib/avisos-iniciales.json" with { type: "json" };

const db = new PGlite();
async function ejecutar(input) {
  const sentencias = preparar(input);
  return db.transaction(async (tx) => {
    let r;
    for (const s of sentencias) r = await tx.query(s);
    return r.rows;
  });
}
const real = global.fetch;
try {
  await db.exec(readFileSync("schema.sql", "utf8"));
  const cli = Bun.spawnSync(["bun", "scripts/editorial.mjs", "--migracion"]);
  assert.equal(cli.exitCode, 0);
  const { sql_statements } = JSON.parse(cli.stdout.toString());
  for (let i = 0; i < 2; i++)
    await db.transaction(async (tx) => {
      for (const s of sql_statements) await tx.query(s);
    });
  const sql = (strings, ...args) =>
    db
      .query(
        strings.reduce((a, b, i) => a + "$" + i + b),
        args,
      )
      .then((r) => r.rows);
  sql.transaction = (queries) => Promise.all(queries);
  global.fetch = async (url) => {
    if (!url.startsWith("https://news.google.com/")) throw Error("offline");
    return new Response(
      `<rss><channel><item><title>Ciberataque en Quito</title><link>https://news.google.com/rss/articles/CBMi123456789000</link><pubDate>${new Date().toUTCString()}</pubDate><source url="https://medio.ec">Medio</source></item></channel></rss>`,
    );
  };
  const r = await scan(sql);
  assert.deepEqual([r.disponibles, r.nuevos, r.repetidos], [3, 1, 2]);
  assert.equal((await scan(sql)).nuevos, 0);
  assert.equal(
    (await sql`select id from casos union all select id from incidentes`)
      .length,
    0,
  );
  const aporte = {
    accion: "aportar",
    tema: "incidente",
    revisada: true,
    fuente: "https://www.primicias.ec/noticias/nota-publica/",
    desde: "1",
  };
  assert.equal((await ejecutar(aporte)).length, 1);
  assert.equal((await ejecutar(aporte)).length, 0);
  assert.equal(
    (
      await ejecutar({
        ...aporte,
        desde: undefined,
        fuente: "https://primicias.ec/amp/noticias/nota-publica",
      })
    ).length,
    0,
  );
  assert.equal(
    (await sql`select revisado from aportes where id=1`)[0].revisado,
    true,
  );
  for (const fuente of [
    "https://www.primicias.ec/f.zip",
    "https://www.primicias.ec/%252Ezip",
    "https://localhost/private",
    "https://news.google.com/rss/articles/CBMi123456789000",
    "https://www.primicias.ec/noticia?token=x",
  ])
    assert.throws(() => preparar({ ...aporte, fuente }));
  for (const entidad of ["aviso", "ficha"]) {
    const id = "prueba-" + entidad;
    const fuente = "https://www.primicias.ec/noticias/" + id;
    const documento = {
      ...(entidad === "ficha" ? seed[0] : avisos[0]),
      id,
      nombre: "Entidad " + entidad,
      fuentes: [{ url: fuente, medio: "Prensa", titulo: "Declaración" }],
    };
    if (entidad === "ficha") {
      documento.cronologia = [];
      documento.analisis = [];
      documento.filtracion = "descartada_por_entidad";
      documento.estado = "aclaracion";
    } else {
      documento.grupo = "revision";
      delete documento.riesgo;
    }
    const alta = {
      accion: "alta",
      entidad,
      id,
      version: 0,
      motivo: "Verificación de la fuente pública",
      revisada: true,
      fuente,
      documento,
      evidencia: entidad === "ficha" ? "desmentido" : "alerta",
    };
    assert.throws(() => preparar({ ...alta, revisada: false }));
    assert.throws(() => preparar({ ...alta, evidencia: "exposicion" }));
    assert.throws(() =>
      preparar({ ...alta, documento: { ...documento, fuentes: [] } }),
    );
    assert.throws(() =>
      preparar({
        ...alta,
        documento: { ...documento, nombre: "correo@example.org" },
      }),
    );
    assert.equal((await ejecutar(alta))[0].version, 1);
    assert.equal(
      (await ejecutar({ ...alta, accion: "modificar", version: 1 })).length,
      0,
    );
    assert.equal((await ejecutar(alta)).length, 0);
    const cambio = {
      ...alta,
      accion: "modificar",
      version: 1,
      documento: { ...documento, nombre: "O'Brien \\' ; SELECT 1; --" },
    };
    assert.equal((await ejecutar(cambio))[0].version, 2);
    assert.equal((await ejecutar(cambio)).length, 0);
    const retirar = {
      ...alta,
      accion: "retirar",
      version: 2,
      documento: undefined,
      evidencia: "rectificacion",
    };
    assert.equal((await ejecutar(retirar))[0].visible, false);
    assert.equal((await ejecutar({ ...cambio, version: 3 })).length, 0);
    const copia = {
      ...alta,
      id: "duplicado",
      documento: { ...documento, id: "duplicado", nombre: "Otro" },
    };
    assert.equal((await ejecutar(copia)).length, 0);
    const restaurar = {
      ...alta,
      accion: "restaurar",
      recuperar: 1,
      version: 3,
    };
    assert.equal(
      (await ejecutar({ ...restaurar, documento: cambio.documento })).length,
      0,
    );
    assert.deepEqual((await ejecutar(restaurar))[0], {
      id,
      version: 4,
      visible: true,
    });
    const logs =
      await sql`select contexto,anterior from bitacora_editorial where id=${id} order by version`;
    assert.deepEqual(
      logs.map((r) => r.contexto.accion),
      ["alta", "modificar", "retirar", "restaurar"],
    );
    assert.equal(logs[3].anterior.visible, false);
    assert.equal(logs[1].contexto.motivo, alta.motivo);
    if (entidad === "aviso") {
      await db.exec("alter table incidentes disable trigger auditar_aviso");
      assert.equal((await ejecutar({ ...retirar, version: 4 })).length, 0);
      await db.exec("alter table incidentes enable trigger auditar_aviso");
    }
  }
  console.log(
    "OK PostgreSQL aislado: RSS, origen, web, validación, historial, conflictos, retiros y restauraciones",
  );
} finally {
  global.fetch = real;
  await db.close();
}
