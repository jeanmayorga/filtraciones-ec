import { db, fichas } from "../../../lib/store.mjs";
import { incidentesRegistro } from "../../../lib/avisos.mjs";
import { reply, read, limit } from "../../../lib/server.mjs";
import { comentarioSchema } from "../../../lib/gestion.mjs";
import { slug } from "../../../lib/validate.mjs";
async function existe(id) {
  if (process.env.DATABASE_URL) {
    const [row] =
      await db()`select exists(select 1 from casos where id=${id} and visible union all select 1 from incidentes where id=${id} and visible) as visible`;
    return row.visible;
  }
  const rows = await fichas();
  return (
    rows.some((c) => c.id === id) ||
    (await incidentesRegistro(rows)).some((a) => a.id === id)
  );
}
export async function GET({ url }) {
  const id = url.searchParams.get("incidente");
  if (!slug.safeParse(id).success || !(await existe(id)))
    return reply({ error: "Aviso no disponible." }, 404);
  if (!process.env.DATABASE_URL) return reply([]);
  return reply(
    await db()`select id,alias,texto,creado from comentarios where incidente=${id} and estado='aprobado' order by creado desc limit 50`,
  );
}
export async function POST({ request }) {
  const parsed = comentarioSchema.safeParse(await read(request));
  if (!parsed.success)
    return reply(
      {
        error:
          "Revisa el alias y el texto. Evita enlaces, números de contacto y datos personales.",
      },
      400,
    );
  if (!process.env.DATABASE_URL)
    return reply({ error: "Comentarios no disponibles." }, 503);
  const sql = db(),
    { incidente, alias, texto } = parsed.data;
  if (!(await limit(request, sql)))
    return reply({ error: "Demasiados envíos. Intenta más tarde." }, 429);
  if (!(await existe(incidente)))
    return reply({ error: "Aviso no disponible." }, 404);
  const [comentario] =
    await sql`insert into comentarios (incidente,alias,texto,estado) values (${incidente},${alias},${texto},'aprobado') returning id,alias,texto,creado`;
  return reply(comentario, 201);
}
