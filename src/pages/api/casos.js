import { incidentesRegistro } from "../../../lib/avisos.mjs";
import { casos, fichas } from "../../../lib/store.mjs";
import { filtrar, ultima, csv } from "../../../lib/shared.mjs";
import { api } from "../../../lib/server.mjs";
export async function GET({ request: req }) {
  const p = Object.fromEntries(new URL(req.url).searchParams);
  if ((p.q || "").length > 100)
    return api({ error: "Consulta demasiado larga" }, 400);
  const seguridad = p.categoria === "incidente";
  const all = seguridad
      ? await incidentesRegistro(await fichas())
      : await casos(),
    items = filtrar(all, p);
  if (p.formato === "csv")
    return new Response(csv(items, p.categoria), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": seguridad
          ? 'attachment; filename="incidentes-ec.csv"'
          : 'attachment; filename="filtraciones-ec.csv"',
        "Access-Control-Allow-Origin": "*",
      },
    });
  return api({ total: items.length, actualizado: ultima(all), casos: items });
}
