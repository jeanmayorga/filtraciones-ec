import { createHmac } from "node:crypto";
import { site } from "./shared.mjs";

// Shared by all readers of a public page for an hour. No visitor identifier.
export function sello(pagina, hora = Math.floor(Date.now() / 3600000)) {
  const key = process.env.CRON_SECRET;
  if (
    !key ||
    !/^\/(?:[a-z0-9-]+(?:\/[a-z0-9-]+)?)?$/.test(pagina) ||
    pagina.length > 140 ||
    pagina === "/editor"
  )
    return null;
  return createHmac("sha256", key)
    .update("vista:" + hora + ":" + pagina)
    .digest("base64url");
}
export const origenes = [
  "directo",
  "interno",
  "google",
  "x",
  "facebook",
  "instagram",
  "whatsapp",
  "telegram",
  "linkedin",
  "otros",
];
export function validaVista(data) {
  if (
    typeof data?.pagina !== "string" ||
    typeof data.sello !== "string" ||
    !origenes.includes(data.origen)
  )
    return false;
  const hora = Math.floor(Date.now() / 3600000);
  return [hora, hora - 1].some((h) => sello(data.pagina, h) === data.sello);
}
export function origenPermitido(req) {
  return (
    [new URL(req.url).origin, new URL(site).origin].includes(
      req.headers.get("origin"),
    ) &&
    !/bot\b|crawler|spider|headless|preview|facebookexternalhit/i.test(
      req.headers.get("user-agent") || "",
    )
  );
}

export async function resumenVistas(sql) {
  const [row] = await sql`
 with reloj as (
 select date_trunc('minute',now()) as m, now() at time zone 'America/Guayaquil' as local_ec
 ), base as (
 select pagina,origen,minuto,vistas, minuto at time zone 'America/Guayaquil' as ec
 from vistas_minuto,reloj
 where minuto >= (local_ec::date - 30)::timestamp at time zone 'America/Guayaquil'
 ), cifras as (
 select coalesce(sum(vistas) filter(where minuto>m-interval '5 minutes'),0) as cinco,
 coalesce(sum(vistas) filter(where minuto>m-interval '30 minutes'),0) as treinta,
 coalesce(sum(vistas) filter(where ec::date=local_ec::date),0) as hoy,
 coalesce(sum(vistas) filter(where ec>=date_trunc('month',local_ec)),0) as mes
 from base cross join reloj
 ), horas as (
 select to_char(h,'DD/MM HH24:MI') etiqueta,coalesce(sum(vistas),0) total
 from reloj cross join lateral generate_series(date_trunc('hour',local_ec)-interval '23 hours',date_trunc('hour',local_ec),interval '1 hour') h
 left join base on date_trunc('hour',ec)=h group by h order by h
 ), dias as (
 select to_char(d,'DD/MM') etiqueta,coalesce(sum(vistas),0) total
 from reloj cross join lateral generate_series(local_ec::date-29,local_ec::date::timestamp,interval '1 day') d
 left join base on ec::date=d::date group by d order by d
 ), recientes as (select * from base,reloj where ec::date>=local_ec::date-29),
 principales as (
 select pagina etiqueta,sum(vistas) total from recientes where pagina like '/casos/%' or pagina like '/incidente/%' group by pagina order by total desc,pagina limit 10
 ), canales as (
 select origen etiqueta,sum(vistas) total from recientes group by origen order by total desc,origen
 )
 select row_to_json(cifras) totales,to_char(local_ec,'DD/MM/YYYY HH24:MI') corte,
 (select json_agg(horas) from horas) horas,(select json_agg(dias) from dias) dias,
 (select json_agg(principales) from principales) casos,
 (select json_agg(canales) from canales) origenes from cifras,reloj`;
  return row;
}

export async function marcarPresencia(sql, id) {
  const clave = createHmac("sha256", process.env.CRON_SECRET)
    .update("presencia:" + id)
    .digest("hex");
  // El SELECT ve la instantánea previa a la escritura. Contamos esta clave una sola vez.
  const [row] = await sql`with pulso as (
    insert into presencia (clave, vence)
    values (${clave}, now() + interval '90 seconds')
    on conflict (clave) do update set vence = excluded.vence
    where presencia.vence < now() + interval '80 seconds'
  ) select 1 + count(*)::int as total from presencia
    where vence > now() and clave <> ${clave}`;
  return row.total;
}

export async function enLinea(sql) {
  const [row] = await sql`with limpieza as (
    delete from presencia where vence <= now()
  ) select count(*)::int as total from presencia where vence > now()`;
  return row.total;
}
