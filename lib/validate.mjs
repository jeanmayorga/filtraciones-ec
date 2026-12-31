import { roles } from "./observatorio.mjs";
import { z } from "zod";
import {
  gravedad,
  diasEC,
  incidentes,
  filtraciones,
  grupo,
} from "./shared.mjs";
const text = (n) => z.string().trim().min(1).max(n);
export const slug = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  .max(96);
const fecha = z.iso.date().refine((v) => v <= diasEC());
export function enlace(value) {
  try {
    const u = new URL(value);
    if (
      u.protocol !== "https:" ||
      u.username ||
      u.password ||
      u.port ||
      /(^|\.)news\.google\.com$/i.test(u.hostname) ||
      !/^([a-z0-9-]+\.)+[a-z]{2,}$/i.test(u.hostname) ||
      /\.(local|internal|localhost|test|invalid)$/i.test(u.hostname) ||
      u.pathname.length < 2 ||
      u.href.length > 1200
    )
      return null;
    return u;
  } catch {
    return null;
  }
}
export function fuentePublica(url) {
  const u = enlace(url);
  if (
    !u ||
    u.search ||
    u.hash ||
    /\d{10}|@|\.(zip|csv|xls|xlsx|sql|rar|txt)$/i.test(decodeSafe(u.pathname))
  )
    return null;
  if (
    ![
      "gob.ec",
      "edu.ec",
      "primicias.ec",
      "ecuavisa.com",
      "eluniverso.com",
      "elcomercio.com",
      "lahora.com.ec",
      "expreso.ec",
      "teleamazonas.com",
      "vistazo.com",
      "extra.ec",
      "asambleanacional.gob.ec",
      "registroficial.gob.ec",
      "eset.com",
      "elmercurio.com.ec",
      "planv.com.ec",
      "nestle.com.ec",
      "nestle.com",
      "radiopichincha.com",
      "radiocentro.com.ec",
      "enfoquec.com",
      "eltelegrafo.com.ec",
      "gk.city",
      "univie.ac.at",
      "bce.fin.ec",
      "elcomercio.com.ec",
    ].some((d) => u.hostname === d || u.hostname.endsWith("." + d))
  )
    return null;
  return u.href;
}
function decodeSafe(s) {
  try {
    return decodeURIComponent(s);
  } catch {
    return "@";
  }
}
const url = text(1200).refine((s) => !!enlace(s));
export const ficha = z
  .object({
    id: slug,
    nombre: text(90),
    sector: text(60),
    fecha,
    estado: z.enum(["documentada", "sin_confirmar", "aclaracion"]),
    incidente: z.object({
      tipo: text(60),
      estado: z.enum(Object.keys(incidentes)),
    }),
    filtracion: z.enum(Object.keys(filtraciones)),
    personasAfectadas: z.object({
      total: z.number().int().positive().safe().nullable(),
      nota: text(350),
    }),
    riesgo: z.enum(Object.keys(gravedad)),
    motivoGravedad: text(600),
    datos: z.array(text(50)).min(1).max(12),
    detalle: text(600),
    titulo: text(155),
    resumen: text(1400),
    alcance: text(1300),
    accion: text(800),
    fuentes: z
      .array(z.object({ medio: text(80), titulo: text(200), url }))
      .min(1)
      .max(16),
    analisis: z
      .array(
        z.object({
          titulo: text(130),
          texto: text(1200),
          referencias: z.array(url).min(1).max(16),
        }),
      )
      .max(12)
      .optional(),
    cronologia: z
      .array(
        z.object({
          fecha,
          hecho: text(500),
          url,
          roles: z
            .array(z.enum(Object.keys(roles)))
            .max(7)
            .optional(),
        }),
      )
      .max(25),
    revision: fecha,
  })
  .refine(
    (c) =>
      (c.analisis ?? []).every(
        ({ referencias }) =>
          new Set(referencias).size === referencias.length &&
          referencias.every((ref) => c.fuentes.some((f) => f.url === ref)),
      ),
    { path: ["analisis", "referencias"] },
  )
  .refine((c) => c.estado === grupo(c.filtracion), { path: ["filtracion"] })
  .refine(
    (c) => c.personasAfectadas.total === null || c.filtracion === "documentada",
    { path: ["personasAfectadas", "total"] },
  )
  .refine((c) =>
    c.cronologia.every((h) => c.fuentes.some((f) => f.url === h.url)),
  );
