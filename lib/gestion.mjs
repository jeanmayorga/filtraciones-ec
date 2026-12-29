import { normalizar, sinContacto } from "./comentarios.mjs";
import { reply } from "./server.mjs";
import { z } from "zod";
import { slug, enlace } from "./validate.mjs";
import { diasEC, gravedad } from "./shared.mjs";
const texto = (n) => z.string().trim().min(1).max(n);
export const avisoSchema = z.object({
  id: slug,
  nombre: texto(90),
  grupo: z.enum(["seguridad", "revision"]),
  sector: texto(60),
  dia: z.iso.date().refine((d) => d <= diasEC()),
  tipo: texto(70),
  titular: texto(155),
  texto: texto(1400),
  consejo: z.string().trim().max(800).optional(),
  riesgo: z.enum(Object.keys(gravedad)).optional(),
  fuentes: z
    .array(
      z.object({
        medio: texto(80),
        url: texto(1200).refine((v) => !!enlace(v)),
      }),
    )
    .min(1)
    .max(10),
});
export async function guardarAviso(sql, b) {
  const aviso = avisoSchema.parse(b.aviso);
  const data = JSON.stringify(aviso);
  if (
    !Number.isSafeInteger(b.version) ||
    b.version < 0 ||
    typeof b.visible !== "boolean"
  )
    return [];
  if (b.version === 0)
    return sql`insert into incidentes(id,aviso,visible) select ${aviso.id},${data}::jsonb,${b.visible} where not exists(select 1 from casos where id=${aviso.id}) on conflict do nothing returning version`;
  return sql`update incidentes set aviso=${data}::jsonb,visible=${b.visible},version=version+1,actualizado=now() where id=${aviso.id} and version=${b.version} and not exists(select 1 from casos where id=${aviso.id} and visible) returning version`;
}

export async function gestionar(sql, b) {
  if (b.accion === "aviso") {
    const out = await guardarAviso(sql, b);
    return out.length
      ? reply({ ok: true })
      : reply(
          {
            error:
              "El identificador ya existe o el aviso cambió. Actualiza antes de reintentar.",
          },
          409,
        );
  }
  if (!/^\d{1,18}$/.test(String(b.id)))
    return reply({ error: "Identificador inválido." }, 400);
  if (b.accion === "moderar") {
    const estado = z
      .enum(["aprobado", "rechazado", "eliminar"])
      .parse(b.estado);
    const out =
      estado === "eliminar"
        ? await sql`delete from comentarios where id=${String(b.id)} and estado=${b.anterior} returning id`
        : await sql`update comentarios set estado=${estado}, revisado=now() where id=${String(b.id)} and estado=${b.anterior} returning id`;
    return out.length
      ? reply({ ok: true })
      : reply({ error: "El comentario cambió. Actualiza el panel." }, 409);
  }
  return reply({ error: "Acción no disponible." }, 400);
}
export const comentarioSchema = z.object({
  incidente: slug,
  alias: z
    .string()
    .transform(normalizar)
    .pipe(
      texto(35)
        .regex(/^[\p{L}][\p{L}\p{M}0-9 _-]*$/u)
        .refine(sinContacto),
    ),
  texto: z.string().transform(normalizar).pipe(texto(600).refine(sinContacto)),
  token: z.string().max(2048).optional(),
  website: z.literal("").optional(),
});
