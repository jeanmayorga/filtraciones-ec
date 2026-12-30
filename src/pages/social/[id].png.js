import { tituloRequerimiento } from "../../../lib/seo.mjs";
import { renderAsync } from "@resvg/resvg-js";
import font from "@expo-google-fonts/inter/600SemiBold/Inter_600SemiBold.ttf?inline";
import { fichaPublica, esIncidente } from "../../../lib/store.mjs";
import { fecha, filtraciones, gravedad } from "../../../lib/shared.mjs";
import opentype from "opentype.js";
const face = opentype.parse(
  Uint8Array.from(Buffer.from(font.split(",")[1], "base64")).buffer,
);
function line(text, x, y, size, max = 1060, color = "#19191b") {
  const fit = Math.min(size, (size * max) / face.getAdvanceWidth(text, size));
  return `<path fill="${color}" d="${face.getPath(text, x, y, fit).toPathData(2)}"/>`;
}
export async function GET({ params }) {
  const c = await fichaPublica(params.id);
  if (!c) return new Response(null, { status: 404 });
  const solicitud = tituloRequerimiento(c);
  const lines = c.nombre.match(/.{1,23}(?:\s|$)|.{1,23}/gu) || [];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><rect width="1200" height="630" fill="#faf9f6"/><path fill="#ffd141" d="M0 0H600V18H0Z"/><path fill="#1746a0" d="M600 0H900V18H600Z"/><path fill="#c52a24" d="M900 0H1200V18H900Z"/>${line("filtraciones.ec", 70, 104, 42)}${line(fecha(c.fecha), 879, 104, 30, 240)}${lines
    .slice(0, 3)
    .map((t, i) => line(t, 70, 225 + 72 * i, 57))
    .join(
      "",
    )}${lines.length < 3 ? line(solicitud ?? (c.titulo.length > 64 ? c.titulo.slice(0, 61) + "…" : c.titulo), 70, 369, 30) : ""}${line(solicitud ? "Filtración sin confirmar" : "Gravedad potencial · " + gravedad[c.riesgo], 70, 475, 39, 1060, solicitud ? "#374151" : "#af211d")}${line(solicitud ? "Registro independiente" : esIncidente(c) ? "Alerta de seguridad" : "Filtración · " + filtraciones[c.filtracion], 70, 549, 37)}</svg>`;
  return new Response(
    (await renderAsync(svg, { font: { loadSystemFonts: false } })).asPng(),
    {
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "public,s-maxage=300",
      },
    },
  );
}
