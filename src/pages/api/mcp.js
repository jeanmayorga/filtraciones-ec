import { casos } from "../../../lib/store.mjs";
import {
  filtrar,
  absolute,
  incidentes,
  filtraciones,
} from "../../../lib/shared.mjs";
import { reply, read } from "../../../lib/server.mjs";
const tool = {
  name: "buscar_casos",
  description:
    "Consulta el registro público de Ecuador por entidad o categoría de datos, sin datos de víctimas. Detalla el incidente, la filtración y las personas afectadas por separado. Devuelve hasta 30 fichas con enlaces.",
  inputSchema: {
    type: "object",
    properties: {
      q: { type: "string", maxLength: 100 },
      estado: {
        type: "string",
        enum: ["documentada", "sin_confirmar", "aclaracion"],
      },
      incidente: { type: "string", enum: Object.keys(incidentes) },
      filtracion: { type: "string", enum: Object.keys(filtraciones) },
      anio: { type: "string", pattern: "^[0-9]{4}$" },
    },
    additionalProperties: false,
  },
  annotations: { readOnlyHint: true, destructiveHint: false },
};
// Streamable HTTP exige 405 si no hay canal SSE ni sesiones. Con 404 el cliente registra un error.
const soloPost = () =>
  new Response(null, { status: 405, headers: { Allow: "POST" } });
export const GET = soloPost;
export const DELETE = soloPost;
export async function POST({ request: req }) {
  const origin = req.headers.get("origin");
  if (origin && new URL(req.url).origin !== origin)
    return reply({ error: "Origen no admitido" }, 403);
  const b = await read(req, 16384),
    id = b?.id ?? null;
  const fail = (code, message, status = 200) =>
    reply({ jsonrpc: "2.0", id, error: { code, message } }, status);
  if (b?.jsonrpc !== "2.0" || typeof b.method !== "string")
    return fail(-32600, "Solicitud no válida", 400);
  if (!("id" in b)) return new Response(null, { status: 202 });
  const send = (result) => reply({ jsonrpc: "2.0", id, result });
  switch (b.method) {
    case "initialize":
      return send({
        protocolVersion: ["2025-11-25", "2025-06-18", "2025-03-26"].includes(
          b.params?.protocolVersion,
        )
          ? b.params.protocolVersion
          : "2025-06-18",
        capabilities: { tools: {} },
        serverInfo: { name: "filtraciones-ec", version: "1.0.0" },
      });
    case "ping":
      return send({});
    case "tools/list":
      return send({ tools: [tool] });
    case "tools/call": {
      const a = b.params?.arguments || {};
      if (
        Array.isArray(a) ||
        typeof a !== "object" ||
        b.params?.name !== tool.name ||
        !Object.entries(a).every(
          ([k, v]) =>
            Object.hasOwn(tool.inputSchema.properties, k) &&
            typeof v === "string" &&
            v.length <= 100,
        ) ||
        (a.estado &&
          !tool.inputSchema.properties.estado.enum.includes(a.estado)) ||
        (a.incidente && !Object.hasOwn(incidentes, a.incidente)) ||
        (a.filtracion && !Object.hasOwn(filtraciones, a.filtracion)) ||
        (a.anio && !/^\d{4}$/.test(a.anio))
      )
        return fail(-32602, "Parámetros inválidos");
      let all;
      try {
        all = await casos();
      } catch {
        return fail(-32603, "El registro no está disponible");
      }
      const rows = filtrar(all, a)
        .slice(0, 30)
        .map((c) => ({ ...c, url: absolute("/casos/" + c.id) }));
      return send({ content: [{ type: "text", text: JSON.stringify(rows) }] });
    }
    default:
      return fail(-32601, "Método no disponible");
  }
}
