import { createHmac } from "node:crypto";
import { site } from "./shared.mjs";

export function normalizar(valor) {
  return valor
    .normalize("NFKC")
    .replace(/[\p{Cf}\uFE00-\uFE0F]/gu, "")
    .trim();
}

export function sinContacto(valor) {
  const texto = normalizar(valor);
  return !/[\u0000-\u0008\u000B\u000C\u000E-\u001F]|(?:\p{Nd}[\s().+_/-]*){7}|@|https?:|www\s*\.|[\p{L}\d-]+[.。](?:com|ec|net|org|io|me|co|app|info|xyz|online|link|dev|ly|biz)\b|\barroba\b/iu.test(
    texto,
  );
}

export function estadoComentario({ alias, texto }, verificado) {
  const mensaje = normalizar(alias + " " + texto).toLowerCase();
  const revisar =
    /[<>]|(?:\p{Nd}[^\p{Nd}]{0,3}){7}|\b(?:whatsapp|telegram|contraseña|clave|cvv|dirección|domicilio|vendo|compro|descarga|escríbeme|inversión|ganancias|contacta|gratis)\b|[\p{L}\d-]+\s*[.。]\s*(?:com|ec|org|net)\b|[\p{L}\d-]+\.[\p{L}]{2,}|(.)\1{5,}/iu;
  return !verificado || revisar.test(mensaje) ? "pendiente" : "aprobado";
}

export async function verificarTurnstile(token, secret, request = fetch) {
  if (!token || !secret) return false;
  const res = await request(
    "https://challenges.cloudflare.com/turnstile/v0/siteverify",
    {
      method: "POST",
      body: new URLSearchParams({ secret, response: token }),
      signal: AbortSignal.timeout(6000),
    },
  );
  if (!res.ok) throw Error("Verificación no disponible");
  const data = await res.json();
  return (
    data.success === true &&
    data.action === "comentario" &&
    data.hostname === new URL(site).hostname
  );
}

// La reserva y la inserción se confirman juntas, incluso con envíos simultáneos.
export async function guardarComentario(
  sql,
  { incidente, alias, texto },
  estado,
  secreto,
) {
  const canonico =
    normalizar(texto)
      .toLowerCase()
      .replace(/[\s\p{P}]+/gu, " ")
      .trim() || texto;
  const clave =
    "comentario:" +
    createHmac("sha256", secreto)
      .update(incidente + "\n" + canonico)
      .digest("hex");
  const [fila] = await sql`with reserva as (
    insert into limites (clave,usos,vence) values (${clave},1,now()+interval '24 hours')
    on conflict (clave) do update set vence=excluded.vence where limites.vence <= now()
    returning clave
  )
  insert into comentarios (incidente,alias,texto,estado)
  select ${incidente},${alias},${texto},${estado} from reserva
  returning id,alias,texto,creado`;
  return fila;
}
