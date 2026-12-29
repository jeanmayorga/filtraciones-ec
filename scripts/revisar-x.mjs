// Solo lee publicaciones públicas. El SQL de salida usa cuentas fijas e IDs numéricos.
import { load } from "cheerio";
import { clean } from "../lib/shared.mjs";
import { relevante } from "../lib/monitor.mjs";
const cuentas = [
  "usuariosdigital",
  "VECERTRadar",
  "VecertFDN",
  "EcuCERT_EC",
  "SuperDatosEC",
];
const local = /ecuador|🇪🇨|\.ec\b|guayaquil|quito|agrocalidad|registrocivilec/;
const tema =
  /clickfix|malware|phishing|filtraci|exposicion|ransomware|data breach|leak|cyberattack|vulnerab|vulneracion|hacke|suplantaci|intermiten|ciberataque|datos personales|unauthorized|exposed|acceso no autorizado|comprometid|estafa|brecha|extorsion/;
const corte = Date.now() - 48 * 3600000;
for (const cuenta of cuentas) {
  const encontrados = new Map();
  let estado = "parcial",
    ultimo = null;
  for (const suffix of ["", "/with_replies"]) {
    let url = new URL("https://nitter.gq/" + cuenta + suffix),
      completo = false;
    try {
      for (let i = 0; i < 8; i++) {
        const r = await fetch(url, {
          signal: AbortSignal.timeout(13000),
          redirect: "error",
        });
        if (!r.ok) break;
        const $ = load(await r.text());
        let fechas = 0,
          viejos = 0;
        $(".timeline-item").each((_, item) => {
          const el = $(item);
          if (el.find(".pinned,.retweet-header").length) return;
          const href = el.find(".tweet-date a").first().attr("href") || "";
          const match = href.match(/^\/(\w+)\/status\/(\d{15,21})/);
          if (!match || match[1].toLowerCase() !== cuenta.toLowerCase()) return;
          const id = match[2],
            ms = Number(BigInt(id) >> 22n) + 1288834974657;
          fechas++;
          if (ms < corte) {
            viejos++;
            return;
          }
          if (!ultimo || BigInt(id) > BigInt(ultimo)) ultimo = id;
          const contenido = clean(el.find(".tweet-content").first().text());
          if (
            cuenta.toLowerCase().startsWith("vecert") &&
            !local.test(contenido)
          )
            return;
          if (!tema.test(contenido) && !relevante(contenido)) return;
          encontrados.set(id, "https://x.com/" + cuenta + "/status/" + id);
        });
        if (!fechas) break;
        const siguiente = $(".show-more a").last().attr("href");
        if (viejos >= 2 || !siguiente) {
          completo = true;
          break;
        }
        const next = new URL(siguiente, url);
        if (
          next.origin !== url.origin ||
          next.pathname !== url.pathname ||
          next.href === url.href
        )
          break;
        url = next;
      }
    } catch {}
    if (completo) {
      estado = suffix ? "publicaciones y respuestas" : "solo publicaciones";
    } else if (suffix)
      estado = estado === "solo publicaciones" ? estado : "cobertura parcial";
  }
  if (!ultimo && estado === "cobertura parcial")
    estado = "sin acceso verificable";
  const links = [...encontrados.values()];
  const sql = `with nuevas as (
 insert into aportes(url,origen)
 select link,'X · @${cuenta}' from unnest(array[${links.map((l) => "'" + l + "'").join(",")}]::text[]) link
 where not exists(select 1 from casos, jsonb_array_elements(ficha->'fuentes') f where f->>'url'=link)
 and not exists(select 1 from incidentes,jsonb_array_elements(aviso->'fuentes') f where f->>'url'=link)
 on conflict do nothing returning url
 ), resumen as (
 insert into monitor_x(cuenta,ultimo_id,estado,nuevos) values ('${cuenta}',${ultimo ? "'" + ultimo + "'" : "null"},'${estado}',(select count(*) from nuevas))
 on conflict(cuenta) do update set ultima_consulta=now(),ultimo_id=coalesce(excluded.ultimo_id,monitor_x.ultimo_id),estado=excluded.estado,nuevos=excluded.nuevos returning cuenta,estado,nuevos)
 select *,array(select url from nuevas) enlaces from resumen`;
  console.log(JSON.stringify({ cuenta, estado, links, sql }));
}
