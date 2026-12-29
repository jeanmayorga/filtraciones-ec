import { fuentes } from "../lib/monitor.mjs";
import { enLinea, marcarPresencia } from "../lib/vistas.mjs";
import { PGlite } from "@electric-sql/pglite";
import { guardar, aportar, detalleFicha, fichaPublica } from "../lib/store.mjs";
import { scan } from "../lib/scan.mjs";
import { limit } from "../lib/server.mjs";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const pg = new PGlite();
const seed = JSON.parse(readFileSync("data.json", "utf8"))[0];
const sql = (strings, ...values) =>
  pg
    .query(
      strings.reduce((a, b, i) => a + "$" + i + b),
      values,
    )
    .then((r) => r.rows);
sql.transaction = (queries) => Promise.all(queries);
try {
  await pg.exec(readFileSync("schema.sql", "utf8"));
  assert.equal((await guardar(sql, seed, 0, false))[0].version, 1);
  assert.equal((await guardar(sql, seed, 0, true)).length, 0);
  assert.equal((await guardar(sql, seed, 1, true))[0].version, 2);
  assert.equal((await guardar(sql, seed, 1, false)).length, 0);
  assert.equal(
    (await sql`select * from revisiones`)[0].anterior.visible,
    false,
  );
  assert.equal(
    (
      await aportar(
        sql,
        "https://www.primicias.ec/prueba/",
        "correccion",
        seed.id,
      )
    ).length,
    1,
  );
  assert.equal(
    (await aportar(sql, "https://www.primicias.ec/prueba/", "ciudadania"))
      .length,
    0,
  );
  process.env.CRON_SECRET = "sample".repeat(6);
  assert.equal(await enLinea(sql), 0);
  assert.equal(await marcarPresencia(sql, "a"), 1);
  assert.equal(await marcarPresencia(sql, "a"), 1);
  assert.equal(await enLinea(sql), 1);
  assert.equal(await marcarPresencia(sql, "b"), 2);
  assert.equal(await enLinea(sql), 2);
  await sql`update presencia set vence = now() - interval '1 second'`;
  assert.equal(await marcarPresencia(sql, "b"), 1);
  assert.equal(await enLinea(sql), 1);
  assert.equal((await sql`select * from presencia`).length, 1);
  assert.equal((await sql`select * from vistas_minuto`).length, 0);
  const r = new Request("https://localhost", {
    headers: { "x-forwarded-for": "192.0.2.61" },
  });
  for (let i = 0; i < 8; i++) assert.equal(await limit(r, sql), i < 6);
  global.fetch = async (origin) => {
    if (!origin.includes("primicias")) throw Error("test partial outage");
    return new Response(
      '<h3><a href="/noticias/prueba-de-datos-personales">Datos personales</a></h3>',
    );
  };
  const news = await scan(sql);
  assert.equal(news.nuevos, 1);
  assert.equal(news.fuentes.length, fuentes.length);
  assert.ok(news.fuentes.some((x) => x.detectados === null));
  assert.equal(
    (await sql`select resumen from monitor_estado where id=1`)[0].resumen
      .nuevos,
    1,
  );
  assert.equal((await scan(sql)).nuevos, 0);
  assert.equal((await sql`select count(*) as total from casos`)[0].total, 1);
  await guardar(sql, seed, 2, false);
  assert.equal(await fichaPublica(seed.id, sql), undefined);
  assert.equal((await detalleFicha(seed.id, sql)).ficha, undefined);
  const principal = { ...seed, id: "principal", revision: "2026-01-01" };
  const otra = { ...seed, id: "otra", revision: "2026-02-01" };
  await guardar(sql, principal, 0, true);
  await guardar(sql, otra, 0, true);
  await guardar(sql, { ...principal, titulo: "Cambio público" }, 1, true);
  const detalle = await detalleFicha(principal.id, sql);
  assert.deepEqual(detalle.ficha, await fichaPublica(principal.id, sql));
  assert.equal(detalle.updated, otra.revision);
  assert.deepEqual(
    detalle.related.map((row) => row.id),
    [otra.id],
  );
  assert.deepEqual(
    detalle.historial.map((row) => row.campos),
    [["titulo"]],
  );
  assert.equal((await detalleFicha("ausente", sql)).ficha, undefined);
  console.log(
    "OK postgres: insert, update, version conflict, visibility, history, inbox dedup, rate limiting",
  );
} finally {
  await pg.close();
}
