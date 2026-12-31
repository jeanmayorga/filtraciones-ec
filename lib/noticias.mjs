import { SaxesParser } from "saxes";
import { clean } from "./shared.mjs";

const dia = 86400000;
export const noticias = [
  [
    "Brechas",
    '("filtración de datos" OR "fuga de datos" OR "brecha de datos" OR "datos expuestos")',
  ],
  [
    "Incidentes",
    '(ciberataque OR ransomware OR "incidente de seguridad" OR "acceso no autorizado")',
  ],
  [
    "Rectificaciones",
    "(desmiente OR descarta OR rectifica OR aclara) (filtración OR hackeo OR ciberataque)",
  ],
].map(([tema, consulta]) => {
  const params = new URLSearchParams({
    q: "Ecuador " + consulta + " when:7d",
    // La edición EC redirige a US:es-419. Usar la edición final sin seguir redirecciones.
    hl: "es-419",
    gl: "US",
    ceid: "US:es-419",
  });
  return [
    "Google News · " + tema,
    "https://news.google.com/rss/search?" + params,
  ];
});

// No resolver redirecciones ni visitar dominios propuestos por el feed.
function articulo({ title, link, pubDate, source }, ahora) {
  if (
    !title ||
    title.length > 500 ||
    !link ||
    link.length > 1200 ||
    !/^https:\/\/news\.google\.com\/rss\/articles\/[\w-]{12,1100}={0,2}(?:\?oc=\d{1,3})?$/.test(
      link,
    ) ||
    !/^https:\/\/(?:[a-z0-9-]+\.)+[a-z]{2,}\/?$/i.test(source) ||
    source.length > 260 ||
    /\.(local|internal|localhost|test|invalid)\/?$/i.test(source)
  )
    return;
  const fecha = Date.parse(pubDate);
  if (
    !Number.isFinite(fecha) ||
    new Date(fecha).toUTCString() !== pubDate ||
    fecha > ahora ||
    fecha < ahora - 7 * dia
  )
    return;
  const s = clean(title);
  if (
    !/\b(ecuador|ecuatorian[oa]s?|quito|guayaquil|iess|spdp|ecucert)\b/.test(
      s,
    ) ||
    !/\b(ciberataques?|ransomware|hacke\w+|incidente de (?:ciber)?seguridad|acceso no autorizado|ataque informatico|datos (?:personales )?(?:expuestos|filtrados|robados)|(?:filtraci\w+|exposicion|brecha|fuga|robo|venta|vulneracion)\b.{0,55}\b(?:datos|informacion|credenciales|seguridad|registros))\b/.test(
      s,
    )
  )
    return;
  return {
    url: link.split("?")[0],
    medio: new URL(source).hostname,
    fecha: pubDate,
  };
}

export function leerNoticias(xml, ahora = Date.now()) {
  const parser = new SaxesParser();
  const pila = [],
    items = new Map();
  let item,
    campo,
    canal = false,
    leidos = 0;
  const invalido = () => {
    throw Error("RSS inválido");
  };
  parser.on("doctype", invalido);
  parser.on("error", invalido);
  parser.on("opentag", ({ name, attributes }) => {
    pila.push(name);
    if (pila.length > 16 || pila[0] !== "rss" || campo) invalido();
    const ruta = pila.join("/");
    if (ruta === "rss/channel") canal = true;
    if (ruta === "rss/channel/item") {
      if (++leidos > 150) invalido();
      item = {};
    }
    if (
      item &&
      pila.length === 4 &&
      ["title", "link", "pubDate", "source"].includes(name)
    ) {
      if (Object.hasOwn(item, name)) invalido();
      campo = name;
      item[name] = name === "source" ? (attributes.url ?? "") : "";
    }
  });
  const texto = (t) => {
    if (campo && campo !== "source") item[campo] += t;
  };
  parser.on("text", texto);
  parser.on("cdata", texto);
  parser.on("closetag", () => {
    if (item && pila.length === 3) {
      const a = articulo(item, ahora);
      if (a) items.set(a.url, a);
      item = null;
    }
    campo = null;
    pila.pop();
  });
  parser.write(xml).close();
  if (!canal) invalido();
  return { leidos, candidatos: [...items.values()].slice(0, 15) };
}

export async function consultarNoticias(url) {
  if (!noticias.some(([, u]) => u === url)) throw Error("Canal desconocido");
  for (let intento = 1; intento <= 2; intento++) {
    let xml;
    try {
      const r = await fetch(url, {
        redirect: "error",
        cache: "no-store",
        headers: { Accept: "application/rss+xml, application/xml, text/xml" },
        signal: AbortSignal.timeout(5500),
      });
      if (!r.ok || !r.body) {
        await r.body?.cancel();
        if (intento === 1 && r.status >= 500) continue;
        throw Error("HTTP " + r.status);
      }
      const chunks = [];
      let n = 0;
      for await (const chunk of r.body) {
        if ((n += chunk.byteLength) > 1000000)
          throw Error("Página demasiado grande");
        chunks.push(chunk);
      }
      xml = new TextDecoder("utf-8", { fatal: true }).decode(
        Buffer.concat(chunks),
      );
    } catch (err) {
      if (intento === 2 || /^(HTTP |Página )/.test(err.message)) throw err;
      continue;
    }
    return { ...leerNoticias(xml), intentos: intento };
  }
}
