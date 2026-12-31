import { z } from "zod";
import { diasEC } from "./shared.mjs";
import { slug } from "./validate.mjs";
import { entidades, palabras } from "./lexico-correspondencia.mjs";

function publico(s) {
  if (
    s.trim() !== s ||
    !/[a-záéíóúüñ]{3}/i.test(s) ||
    /\belena\b/i.test(s.replaceAll("Santa Elena", "")) ||
    /[^a-záéíóúüñA-ZÁÉÍÓÚÜÑ0-9 .,¿?()\n]|[.,?](?![ \n]|$)|\n(?!\n)| {2}/.test(
      s.replaceAll("\n\n", " "),
    ) ||
    /\d[., ]+\d/.test(s)
  )
    return false;
  return s
    .split(/[ .,¿?()\n]+/)
    .every(
      (w) =>
        !w ||
        palabras.has(w.toLowerCase()) ||
        /^(?:[1-9]|[12]\d|3[01]|20\d\d|911)$/.test(w),
    );
}
const fecha = z.iso.date().refine((s) => s <= diasEC());
const copia = {
  asunto: z
    .string()
    .min(8)
    .max(160)
    .refine((s) => !s.includes("\n") && publico(s)),
  texto: z.string().min(16).max(2400).refine(publico),
};
const extractos = z.record(slug, copia.texto).optional();
function porTema(c, mensaje) {
  const ids = Object.keys(mensaje.extractos ?? {});
  return c.fichas.length > 1
    ? ids.length === c.fichas.length && ids.every((id) => c.fichas.includes(id))
    : !mensaje.extractos;
}
const respuesta = z.discriminatedUnion("autorizada", [
  z.strictObject({ fecha, autorizada: z.literal(false) }),
  z.strictObject({ fecha, autorizada: z.literal(true), extractos, ...copia }),
]);
export const numero = z.int().positive().max(2147483646);
export const consulta = z
  .strictObject({
    id: numero,
    fecha,
    entidad: z.string().refine((s) => s === "titular" || entidades.has(s)),
    ...copia,
    extractos,
    estado: z.enum(["enviado", "entregado", "rebotado"]),
    fichas: z.array(slug).max(24),
    tipos: z.record(slug, z.enum(["ficha", "aviso"])).optional(),
    general: z.literal(true).optional(),
    aviso: z.literal(true).optional(),
    omision: z.enum(["identidad", "referencias"]).optional(),
    respuestas: z.array(respuesta).min(1).max(30).optional(),
  })
  .refine(
    (c) =>
      (c.entidad !== "titular" || c.fichas.length === 1) &&
      Object.keys(c.tipos ?? {}).every((id) => c.fichas.includes(id)) &&
      porTema(c, c) &&
      Boolean(c.general) === (c.fichas.length === 0) &&
      new Set(c.fichas).size === c.fichas.length &&
      (!c.respuestas ||
        (c.estado !== "rebotado" &&
          c.respuestas.every(
            (r, i, a) =>
              (!r.autorizada || porTema(c, r)) &&
              r.fecha >= (a[i - 1]?.fecha ?? c.fecha),
          ))),
  );

export const estados = {
  enviado: "Enviado",
  entregado: "Entregado",
  rebotado: "Rebotado",
  respuesta: "Respuesta recibida",
};

export function filtrarArchivo(lista, params) {
  if (params.has("consulta") && !/^[1-9]\d{0,9}$/.test(params.get("consulta")))
    return [];
  const coincide = (k, v) => !params.get(k) || params.get(k) === v;
  const id = params.get("ficha");
  const resultados = lista.filter(
    (c) =>
      coincide("consulta", String(c.id)) &&
      (!id || c.fichas.some((f) => f.id === id)) &&
      (params.get("estado") === "respuesta"
        ? c.respuestas
        : coincide("estado", c.estado)),
  );

  if (!id) return resultados;
  return resultados.map(({ fichas, extractos, respuestas, ...c }) => ({
    ...c,
    fichas: fichas.filter((f) => f.id === id),
    agrupada: fichas.length > 1,
    texto: extractos?.[id] ?? c.texto,
    respuestas: respuestas?.map(({ extractos, ...r }) =>
      extractos ? { ...r, texto: extractos[id] } : r,
    ),
  }));
}
