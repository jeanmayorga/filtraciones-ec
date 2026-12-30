import { fichaEditorial } from "./editorial.mjs";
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
export const esIncidente = (c) =>
  c.filtracion === "sin_confirmar";

export async function casos(conVersion = false) {
  return (await fichas(conVersion)).filter((c) => !esIncidente(c));
}

export async function fichas(conVersion = false) {
  if (!process.env.DATABASE_URL) {
    if (process.env.VERCEL_ENV === "production")
      throw Error("DATABASE_URL requerida");
    return [...seeds, ...incidentes].map(fichaEditorial).toSorted((a, b) =>
      b.fecha.localeCompare(a.fecha),
    );
  }
  return (
    await db()`select ficha,version,actualizado from casos where visible order by ficha->>'fecha' desc, id`
  ).map((r) =>
    conVersion
      ? { ...r.ficha, publicacion: r.actualizado, version: r.version }
      : r.ficha,
  ).map(fichaEditorial);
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
// La API y las imágenes sociales solo necesitan una ficha pública.
export async function fichaPublica(id, sql = process.env.DATABASE_URL && db()) {
  if (!sql) return (await fichas()).find((c) => c.id === id);
  const [row] = await sql`select ficha from casos where id = ${id} and visible`;
  return fichaEditorial(row?.ficha);
}

export async function detalleFicha(id, sql = process.env.DATABASE_URL && db()) {
  if (!sql) {
    const rows = await fichas();
    const ficha = rows.find((c) => c.id === id);
    return {
      ficha,
      updated: ultima(rows),
      related: rows.filter((c) => c.id !== id && c.nombre === ficha?.nombre),
      historial: [],
    };
  }
  // Un solo viaje a Neon. De las demás fichas solo se envían los campos
  // de las tarjetas relacionadas y la fecha que usa la cabecera.
  const [[row], related, historial] = await sql.transaction([
    sql`select ficha, (select max(ficha->>'revision') from casos where visible) as updated
        from casos where visible and id = ${id}`,
    sql`select id, ficha->>'titulo' as titulo, ficha->>'fecha' as fecha,
               ficha->'incidente' as incidente, ficha->>'filtracion' as filtracion
        from casos where visible and id <> ${id} and ficha->>'nombre' = (
          select ficha->>'nombre' from casos where id = ${id} and visible
        ) order by fecha desc, id`,
    cambios(sql, id),
  ]);
  const ficha = fichaEditorial(row?.ficha);
  return { ...row, ficha, updated: ficha && ficha.revision > row.updated ? ficha.revision : row?.updated, related, historial };
}

// Solo se exponen nombres de campos modificados entre dos versiones públicas.
function cambios(sql, id) {
  return sql`with versiones as (
 select caso, anterior->'ficha' f, (anterior->>'visible')::boolean visible, (anterior->>'version')::int v, (anterior->>'actualizado')::timestamptz fecha
 from revisiones where caso = ${id}
 union all select id,ficha,visible,version,actualizado from casos where visible and id = ${id}
 ), eventos as (
 select a.caso,a.fecha,a.v, array(select k from jsonb_object_keys(a.f) k where a.f->k is distinct from b.f->k and k<>'revision') campos
 from versiones a join versiones b on a.caso=b.caso and a.v=b.v+1 where a.visible and b.visible)
 select caso,fecha,v,campos from eventos join casos on casos.id=caso where casos.visible and cardinality(campos)>0 order by fecha desc,v desc,caso`;
}
