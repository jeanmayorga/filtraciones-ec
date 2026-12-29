import { createHmac, timingSafeEqual } from "node:crypto";
import { diasEC, site } from "./shared.mjs";
export const reply = (data, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
  });
export const api = (data, status = 200) =>
  Response.json(data, {
    status,
    headers: {
      "Cache-Control":
        "public, max-age=0, s-maxage=60, stale-while-revalidate=120",
      "Access-Control-Allow-Origin": "*",
      "X-Robots-Tag": "noindex",
    },
  });
// Sin caché, para que el fallo no se siga mostrando cuando vuelva la base.
export function sinRegistro() {
  const r = api(
    { error: "El registro no está disponible. Inténtalo más tarde." },
    503,
  );
  r.headers.set("Cache-Control", "no-store");
  return r;
}
export function auth(req, secret) {
  const sent = req.headers.get("authorization") || "";
  if (!secret || secret.length < 32) return false;
  const expected = Buffer.from("Bearer " + secret),
    actual = Buffer.from(sent);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
export async function read(req, max = 4096) {
  if (
    req.headers.get("content-type")?.split(";")[0].trim() !==
      "application/json" ||
    !req.body
  )
    return null;
  const origin = req.headers.get("origin");
  if (
    origin &&
    new URL(req.url).origin !== origin &&
    new URL(site).origin !== origin
  )
    return null;
  try {
    const reader = req.body.getReader();
    let size = 0,
      chunks = [];
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > max) {
        void reader.cancel().catch(() => {});
        return null;
      }
      chunks.push(value);
    }
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    return null;
  }
}
export async function limit(req, sql) {
  const key = process.env.CRON_SECRET;
  if (!key) throw Error("Falta configuración");
  const ip =
    req.headers.get("x-vercel-forwarded-for") ||
    req.headers.get("x-forwarded-for") ||
    "local";
  const h = createHmac("sha256", key)
    .update(diasEC() + ":" + ip.split(",")[0].trim())
    .digest("hex");
  const rows =
    await sql`insert into limites (clave,usos,vence) values (${h},1,now()+interval '1 hour')
 on conflict(clave) do update set usos=case when limites.vence<now() then 1 else limites.usos+1 end,
 vence=case when limites.vence<now() then now()+interval '1 hour' else limites.vence end
 where limites.vence<now() or limites.usos<6 returning usos`;
  return !!rows.length;
}
