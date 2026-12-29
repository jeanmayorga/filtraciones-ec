import { casos } from "../../../lib/store.mjs";
import { filtrar, ultima, csv } from "../../../lib/shared.mjs";
import { api, sinRegistro } from "../../../lib/server.mjs";
export async function GET({ request: req }) {
  const p = Object.fromEntries(new URL(req.url).searchParams);
  if ((p.q || "").length > 100)
    return api({ error: "Consulta demasiado larga" }, 400);
  let all;
  try {
    all = await casos();
  } catch {
    return sinRegistro();
  }
  const items = filtrar(all, p);
  if (p.formato === "csv")
    return new Response(csv(items), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="filtraciones-ec.csv"',
        "Access-Control-Allow-Origin": "*",
      },
    });
  return api({ total: items.length, actualizado: ultima(all), casos: items });
}
