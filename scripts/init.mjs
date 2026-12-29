import { readFileSync } from "node:fs";
import { db } from "../lib/store.mjs";
import datos from "../data.json" with { type: "json" };
import incidentes from "../lib/incidentes.json" with { type: "json" };
const sql = db();
await sql.transaction(
  readFileSync("schema.sql", "utf8")
    .trim()
    .split(";\n")
    .map((s) => sql.query(s, [])),
);
await sql`insert into casos(id,ficha) select x->>'id',x from jsonb_array_elements(${JSON.stringify([...datos, ...incidentes])}::jsonb) x on conflict do nothing`;
import avisos from "../lib/avisos-iniciales.json" with { type: "json" };
await sql`insert into incidentes(id,aviso,visible) select x->>'id',x,true from jsonb_array_elements(${JSON.stringify(avisos)}::jsonb) x on conflict do nothing`;
console.log("Registro inicializado");
