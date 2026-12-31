import { db, fichas, esIncidente } from "./store.mjs";
import avisos from "./avisos-iniciales.json" with { type: "json" };
import inicial from "./correspondencia-inicial.json" with { type: "json" };
import { consulta, filtrarArchivo } from "./correspondencia.mjs";

// Nunca completar una consulta agrupada con enlaces parciales. El propio
// asunto o texto podría revelar el contenido de una ficha que se retiró.
export function proyectar(filas) {
  return filas
    .flatMap(({ id, documento, enlaces }) => {
      const r = consulta.safeParse(documento);
      if (!r.success || id !== r.data.id || !Array.isArray(enlaces)) return [];
      const { tipos, ...c } = r.data;
      const links = [];
      for (const key of c.fichas) {
        const tipo = tipos?.[key] ?? "ficha";
        const e = enlaces.find((item) => item.id === key && item.tipo === tipo);
        if (!e?.nombre || !e.fecha) return [];
        links.push({
          id: key,
          nombre: e.nombre,
          fecha: e.fecha,
          href: (e.incidente ? "/incidente/" : "/casos/") + key,
        });
      }
      return [
        {
          ...c,
          entidad: c.entidad === "titular" ? links[0].nombre : c.entidad,
          fichas: links,
        },
      ];
    })
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.id - a.id);
}

export async function archivo(
  sql = process.env.DATABASE_URL && db(),
  ficha = null,
) {
  if (!sql) {
    if (process.env.VERCEL_ENV === "production") return null;
    const enlaces = [
      ...(await fichas()).map((c) => ({
        id: c.id,
        tipo: "ficha",
        nombre: c.nombre,
        fecha: c.fecha,
        incidente: esIncidente(c),
      })),
      ...avisos.map((a) => ({
        id: a.id,
        tipo: "aviso",
        nombre: a.nombre,
        fecha: a.dia,
        incidente: true,
      })),
    ];
    return proyectar(
      inicial.map((documento) => ({ id: documento.id, documento, enlaces })),
    );
  }
  try {
    return proyectar(
      await sql`select c.id,c.documento,
      array_to_json(array(select e from enlaces_correspondencia e
        where (c.documento->'fichas') ? e.id)) enlaces
      from correspondencia c where c.visible and (${ficha}::text is null or (c.documento->'fichas') ? ${ficha}::text)`,
    );
  } catch {
    // Fallar cerrado, incluso si falta la migración. Nunca volver a las copias iniciales.
    return null;
  }
}

export async function correosFicha(id, sql) {
  const lista = await archivo(sql, id);
  return filtrarArchivo(
    lista ?? [],
    new URLSearchParams({ ficha: id }),
  ).reverse();
}
