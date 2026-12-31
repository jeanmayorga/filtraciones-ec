import { noticias, consultarNoticias } from "./noticias.mjs";
import { load } from "cheerio";
import { fuentePublica } from "./validate.mjs";
import { clean } from "./shared.mjs";

export const fuentes = [
  [
    "Primicias · filtraciones",
    "https://www.primicias.ec/tag/filtracion-datos/",
  ],
  ["El Universo", "https://www.eluniverso.com/noticias/ecuador/"],
  ["Fiscalía", "https://www.fiscalia.gob.ec/secciones/boletines/"],
  ["El Comercio", "https://www.elcomercio.com/feed/"],
  ["SPDP", "https://www.spdp.gob.ec/prensa/"],
  [
    "Registro Civil",
    "https://www.registrocivil.gob.ec/category/registro-civil/",
  ],
  ["IESS", "https://www.iess.gob.ec/es/sala-de-prensa"],
  ["Primicias · ciberataques", "https://www.primicias.ec/tag/ciberataque/"],
  ["Radio Pichincha", "https://www.radiopichincha.com/feed/"],
  [
    "Ministerio de Telecomunicaciones",
    "https://www.telecomunicaciones.gob.ec/",
  ],
  ["Expreso", "https://www.expreso.ec/ecuador/"],
  [
    "Primicias · ciberseguridad",
    "https://www.primicias.ec/tag/ciberseguridad/",
  ],
  ["Secretaría de Comunicación", "https://www.comunicacion.gob.ec/"],
  ["Alcaldía de Guayaquil", "https://guayaquil.gob.ec/feed/"],
  ["Teleamazonas", "https://www.teleamazonas.com/actualidad/noticias/ecuador/"],
  ["El Mercurio", "https://elmercurio.com.ec/feed/"],
  ["SPDP · novedades", "https://www.spdp.gob.ec/feed/"],
  ["Superintendencia de Bancos", "https://www.superbancos.gob.ec/bancos/feed/"],
  ["Ministerio de Salud", "https://www.salud.gob.ec/feed/"],
  [
    "Superintendencia de Economía Popular y Solidaria",
    "https://www.seps.gob.ec/feed/",
  ],
  ["Ciencias Forenses", "https://www.cienciasforenses.gob.ec/feed/"],
  ["EcuCERT", "https://www.ecucert.gob.ec/"],
  ["Banco Central", "https://www.bce.fin.ec/"],
  ...noticias,
];
export const canales = fuentes.map((f) => f[1]);
const host = (u) => u.hostname.toLowerCase().replace(/^www\./, "");
const mismoSitio = (u, base) =>
  u.protocol === "https:" &&
  !u.username &&
  !u.password &&
  !u.port &&
  host(u) === host(base);
export function clave(url) {
  const u = new URL(url);
  return (
    host(u) +
    u.pathname
      .replace(/^\/amp\//, "/")
      .replace(/\/amp\/?$/, "/")
      .replace(/\/+$/, "")
  );
}
const alerta =
  /\b(?:filtraci(?:on|ones)|exfiltraci(?:on|ones)|filtraron|filtrados?|filtradas?|fuga|vulneraci(?:on|ones)|exposicion|expuestos?|expuestas?|robo|venta|difusion|localizan|acceso no autorizado|revelacion|entrega de (?:datos|informacion)|sustraccion|divulgacion|uso indebido)\b/;
const objeto =
  /\b(?:datos?|informacion|padron|biometria|huellas|grabaciones|credenciales|cedulas?|registros?|historiales?|contrasenas?|usuarios?|clientes?|videovigilancia|confidencial|identidad|correos?|servidores?|sistemas?|archivos?|imagenes|documentos?)\b/;
export function relevante(title) {
  const s = clean(title).replace(/[-_./]+/g, " ");
  if (
    /\b(?:politica (?:de )?(?:privacidad|proteccion de datos)|loteria nacional|sorteo|entrega de cedulas en|turnos para cedulas)\b/.test(
      s,
    )
  )
    return false;
  return (
    (alerta.test(s) && objeto.test(s)) ||
    s.trim() === "datos personales" ||
    /\b(ciberataques?|ciber ataque|ataque (?:cibernetico|informatico)|incidente de (?:ciberseguridad|seguridad (?:digital|informatica))|incidente ciberseguridad|ransomware|hacke(?:o|aron|an)|datos biometricos|filtra datos|base de datos (?:en venta|expuesta)|violacion a la intimidad|sanciones? administrativas?|proteccion de datos personales|suplantacion de identidad|acceso indebido)\b/.test(
      s,
    )
  );
}
export function procesar(raw, origin) {
  const base = new URL(origin);
  const xml =
    /^\s*(?:<\?xml[^>]+>\s*)?<(rss|feed|rdf:RDF)\b/i.test(raw) ||
    /\/feed\/?$/.test(base.pathname);
  const $ = load(raw, { xml }),
    found = new Map();
  if (!xml) $("header,footer,nav,script,style,noscript").remove();
  $(xml ? "item,entry" : "a[href]").each((_, el) => {
    const a = $(el);
    const value = xml
      ? a.find("link").first().attr("href") ||
        a.find("link").first().text().trim()
      : a.attr("href");
    if (!value) return;
    try {
      const link = new URL(value, base);
      if (
        !mismoSitio(link, base) ||
        link.pathname.length < 13 ||
        clave(link.href) === clave(base.href) ||
        /^\/(?:tema|secciones|tag|category|page|autor|temas|autores|search|wp-content|author|buscar|categoria|etiqueta|buscador|feed)(?:\/|$)/i.test(
          link.pathname,
        )
      )
        return;
      const title = xml
        ? a.find("title").first().text()
        : [
            a.text().slice(0, 420),
            a.attr("title"),
            a.attr("aria-label"),
            a.find("img").first().attr("alt"),
          ]
            .filter(Boolean)
            .join(" ");
      if (!relevante(title) && !relevante(decodeURIComponent(link.pathname)))
        return;
      link.search = link.hash = "";
      const url = fuentePublica(link.href);
      if (url) found.set(clave(url), url);
    } catch {}
  });
  return [...found.values()].slice(0, 15);
}
async function descargar(origin) {
  const base = new URL(origin);
  const signal = AbortSignal.timeout(12000);
  let url = base;
  for (let i = 0; i <= 3; i++) {
    const r = await fetch(url.href, {
      signal,
      cache: "no-store",
      redirect: "manual",
      headers: {
        "User-Agent": "FiltracionesEC/1.1 (+https://filtraciones.ec/criterios)",
        Accept:
          "text/html,application/rss+xml,application/atom+xml,application/xml",
        "Accept-Language": "es-EC,es;q=0.9",
      },
    });
    if (r.status >= 300 && r.status < 400 && r.headers.get("location")) {
      await r.body?.cancel();
      const dest = new URL(r.headers.get("location"), url);
      if (!mismoSitio(dest, base)) throw Error("Redirección externa");
      url = dest;
      continue;
    }
    if (!r.ok || !r.body) throw Error("HTTP " + r.status);
    const pieces = [];
    let n = 0;
    for await (const chunk of r.body) {
      n += chunk.byteLength;
      if (n > 4500000) throw Error("Página demasiado grande");
      pieces.push(chunk);
    }
    const raw = Buffer.concat(pieces).toString("utf8");
    if (
      !/<(?:item|entry|a\s+[^>]*href)\b/i.test(raw) ||
      /<title>\s*(?:Just a moment|Access Denied|Attention Required|Request Rejected)/i.test(
        raw,
      )
    )
      throw Error("Sin contenido legible");
    return procesar(raw, url.href);
  }
  throw Error("Demasiadas redirecciones");
}
async function obtener(origin) {
  if (!canales.includes(origin)) throw Error("Canal desconocido");
  if (noticias.some(([, u]) => u === origin)) return consultarNoticias(origin);
  return { candidatos: (await descargar(origin)).map((url) => ({ url })) };
}
export async function titulares(origin) {
  return (await obtener(origin)).candidatos.map((a) => a.url);
}
export async function consultar() {
  const results = await Promise.allSettled(canales.map(obtener));
  const pendientes = new Map();
  const cobertura = results.map((r, i) => {
    const fuente = fuentes[i][0];
    if (r.status === "rejected") {
      const motivo = r.reason?.message;
      return {
        fuente,
        detectados: null,
        motivo:
          /^(HTTP \d+|Sin contenido legible|Redirección externa|Demasiadas redirecciones|Página demasiado grande|RSS inválido)$/.test(
            motivo,
          )
            ? motivo
            : "Sin respuesta",
      };
    }
    const { candidatos, ...metricas } = r.value;
    for (const a of candidatos) {
      const key = clave(a.url);
      if (!pendientes.has(key))
        pendientes.set(key, {
          url: a.url,
          origen: a.medio
            ? [
                fuente,
                a.medio,
                new Date(a.fecha).toISOString().slice(0, 10),
              ].join(" · ")
            : "monitor",
        });
    }
    return { fuente, detectados: candidatos.length, ...metricas };
  });
  const propuestas = [...pendientes.values()];
  return {
    fuentes: cobertura,
    propuestas,
    links: propuestas.map((a) => a.url),
  };
}
