import { enLinea, resumenVistas } from "../../../lib/vistas.mjs";
import { db, guardar } from "../../../lib/store.mjs";
import { ficha } from "../../../lib/validate.mjs";
import { gestionar } from "../../../lib/gestion.mjs";
import { auth, reply, read } from "../../../lib/server.mjs";
import { diasEC } from "../../../lib/shared.mjs";
import { scan } from "../../../lib/scan.mjs";
export async function POST({ request: req }) {
  if (!auth(req, process.env.EDITOR_KEY))
    return reply({ error: "Clave incorrecta o no configurada." }, 401);
  const b = await read(req, 48000);
  try {
    if (!process.env.DATABASE_URL)
      return reply({ error: "Panel sin conexión." }, 401);
    const sql = db();
    if (!b?.accion) return reply({ error: "Acción requerida." }, 400);
    if (["aviso", "moderar"].includes(b.accion)) return await gestionar(sql, b);
    if (b?.accion === "presencia") return reply({ total: await enLinea(sql) });
    if (b?.accion === "vistas") return reply(await resumenVistas(sql));
    if (b?.accion === "monitor") return reply(await scan(sql));
    if (b.accion === "comentarios") {
      if (
        !["aprobado", "rechazado", "pendiente"].includes(b.estado) ||
        !Number.isSafeInteger(b.pagina) ||
        b.pagina < 0 ||
        b.pagina > 1000000
      )
        return reply({ error: "Página o estado inválido." }, 400);
      return reply(
        await sql`select id,incidente,alias,texto,creado,estado from comentarios where estado=${b.estado} order by creado desc,id desc limit 50 offset ${b.pagina * 50}`,
      );
    }
    if (b?.accion === "leer") {
      const [aportes, casos, estadoMonitor, avisos, monitorX, comentarios] =
        await Promise.all([
          sql`select id,url,origen,creado,caso from aportes where not revisado order by creado desc limit 100`,
          sql`select ficha,visible,version from casos order by actualizado desc`,
          sql`select resumen from monitor_estado where id=1`,
          sql`select aviso,visible,version from incidentes order by actualizado desc`,
          sql`select * from monitor_x order by cuenta`,
          sql`select estado,count(*)::int as total from comentarios group by estado`,
        ]);
      return reply({
        aportes,
        totales: Object.fromEntries(
          comentarios.map((c) => [c.estado, c.total]),
        ),
        avisos,
        monitorX,
        casos,
        monitor: estadoMonitor[0]?.resumen ?? null,
      });
    }
    if (b?.accion === "revisar" && /^\d{1,18}$/.test(String(b.id))) {
      await sql`update aportes set revisado=true where id=${String(b.id)}`;
      return reply({ ok: true });
    }
    if (
      b?.accion === "guardar" &&
      typeof b.visible === "boolean" &&
      Number.isSafeInteger(b.version) &&
      b.version >= 0
    ) {
      const r = ficha.safeParse({ ...b.ficha, revision: diasEC() });
      if (!r.success)
        return reply(
          {
            error:
              "Revisa los campos, fechas, gravedad potencial y enlaces de las fuentes. " +
              r.error.issues[0].path.join(" / "),
          },
          400,
        );
      const out = await guardar(sql, r.data, b.version, b.visible);
      if (!out.length)
        return reply(
          {
            error:
              "El identificador ya existe o la versión cambió. Recarga el panel antes de editar.",
          },
          409,
        );
      return reply({ ok: true, version: out[0].version });
    }
    return reply({ error: "Solicitud no válida." }, 400);
  } catch (err) {
    if (err.name === "ZodError")
      return reply(
        {
          error:
            "Revisa los campos de la solicitud. " +
            err.issues[0].path.join(" / "),
        },
        400,
      );
    return reply(
      {
        error:
          "Error de conexión. Comprueba la última versión antes de reintentar.",
      },
      503,
    );
  }
}
