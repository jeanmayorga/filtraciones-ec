import { incidentesRegistro } from "../../lib/avisos.mjs";
import { fichas, esIncidente } from "../../lib/store.mjs";
import { historial } from "../../lib/directorios.mjs";
import { absolute, ultima } from "../../lib/shared.mjs";
import { guides } from "../../lib/guias.mjs";
async function sitemap() {
  const data = await fichas();
  const avisos = await incidentesRegistro(data);
  return [
    ...[
      "/",
      "/filtraciones",
      "/incidentes",
      "/estadisticas",
      "/2026",
      "/empresas",
      "/instituciones",
    ].map((p) => ({
      url: absolute(p),
      lastModified: ultima(data),
    })),
    ...[
      "/correspondencia",
      "/criterios",
      "/politica-editorial",
      "/rectificaciones",
      "/aviso-legal",
      "/derechos",
      ...new Set(data.filter((c) => !esIncidente(c) && c.sector !== "Comunidad").map(historial)),
      "/guias",
      "/alertas",
      "/conectar",
      "/datos",
      "/reportar",
      ...guides.map((g) => "/guias/" + g.id),
    ].map((p) => ({ url: absolute(p) })),
    ...[...data.filter((c) => !esIncidente(c)), ...avisos].map((c) => ({
      url: absolute(c.href ?? "/casos/" + c.id),
      lastModified: c.revision,
    })),
  ];
}

export async function GET() {
  const urls = await sitemap();
  const entries = urls
    .map(
      ({ url, lastModified }) =>
        `<url><loc>${url.replaceAll("&", "&amp;")}</loc>${lastModified ? `<lastmod>${lastModified}</lastmod>` : ""}</url>`,
    )
    .join("");
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries}</urlset>`,
    { headers: { "Content-Type": "application/xml; charset=utf-8" } },
  );
}
