import { neon } from "@neondatabase/serverless";
import { ultima } from "./shared.mjs";
import seeds from "../data.json" with { type: "json" };
export function db() {
  if (!process.env.DATABASE_URL) throw Error("Falta conexión de datos");
  return neon(process.env.DATABASE_URL, {
    fetchOptions: {
      get signal() {
        return AbortSignal.timeout(12500);
      },
    },
  });
}
import incidentes from "./incidentes.json" with { type: "json" };
const idsIncidentes = new Set(incidentes.map((c) => c.id));
export const esIncidente = (c) =>
  idsIncidentes.has(c.id) && c.filtracion === "sin_confirmar";

export async function casos(conVersion = false) {
  return (await fichas(conVersion)).filter((c) => !esIncidente(c));
}

export async function fichas(conVersion = false) {
  if (!process.env.DATABASE_URL) {
    if (process.env.VERCEL_ENV === "production")
      throw Error("DATABASE_URL requerida");
    return [...seeds, ...incidentes].toSorted((a, b) =>
      b.fecha.localeCompare(a.fecha),
    );
  }
  return (
    await db()`select ficha,version,actualizado from casos where visible order by ficha->>'fecha' desc, id`
  ).map((r) =>
    conVersion
      ? { ...r.ficha, publicacion: r.actualizado, version: r.version }
      : r.ficha,
  );
}
export async function ultimaRevision() {
  if (!process.env.DATABASE_URL) return ultima([...seeds, ...incidentes]);
  try {
    const [row] =
      await db()`select max(ficha->>'revision') as revision from casos where visible`;
    return row.revision;
  } catch {
    // Keep informational pages available when the registry is unreachable.
    return null;
  }
}
export async function guardar(sql, ficha, version, visible) {
  if (version === 0)
    return sql`insert into casos(id,ficha,visible) values(${ficha.id},${JSON.stringify(ficha)}::jsonb,${visible}) on conflict do nothing returning version`;
  return sql`update casos set ficha=${JSON.stringify(ficha)}::jsonb, visible=${visible}, version=version+1,actualizado=now() where id=${ficha.id} and version=${version} returning version`;
}
export async function aportar(sql, url, origen, caso = null) {
  return sql`insert into aportes(url,origen,caso) values (${url},${origen},${caso}) on conflict do nothing returning id`;
}
// Only field names cross the database boundary. Never return previous text or private drafts.
export async function cambios(id = null) {
  if (!process.env.DATABASE_URL) return [];
  return db()`with versiones as (
 select caso, anterior->'ficha' f, (anterior->>'visible')::boolean visible, (anterior->>'version')::int v, (anterior->>'actualizado')::timestamptz fecha
 from revisiones where caso=coalesce(${id}::text,caso)
 union all select id,ficha,visible,version,actualizado from casos where visible and id=coalesce(${id}::text,id)
 ), eventos as (
 select a.caso,a.fecha,a.v, array(select k from jsonb_object_keys(a.f) k where a.f->k is distinct from b.f->k and k<>'revision') campos
 from versiones a join versiones b on a.caso=b.caso and a.v=b.v+1 where a.visible and b.visible)
 select caso,fecha,v,campos from eventos join casos on casos.id=caso where casos.visible and cardinality(campos)>0 order by fecha desc,v desc,caso`;
}
