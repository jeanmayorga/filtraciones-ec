import { z } from "zod";
import { ficha, fuentePublica, enlace, slug } from "./validate.mjs";
import { avisoSchema } from "./gestion.mjs";
import { diasEC } from "./shared.mjs";
import { clave } from "./monitor.mjs";
import { sinContacto } from "./comentarios.mjs";

// Solo se genera SQL para el conector autenticado. Ninguna conexión ni publicación aquí.
function publica(valor) {
  const u = enlace(valor);
  if (
    !u ||
    u.href !== valor ||
    valor.includes("?") ||
    valor.includes("#") ||
    /[%]25|[\\\s]/i.test(valor)
  )
    return false;
  let path;
  try {
    path = decodeURIComponent(u.pathname);
  } catch {
    return false;
  }
  if (
    /[@?#\\\x00-\x1f]|\.(zip|gz|tar|csv|xlsx?|sql|rar|txt|7z|json|exe|db|bak)(?:$|\/)/i.test(
      path,
    )
  )
    return false;
  if (u.hostname === "x.com")
    return /^\/\w{1,15}\/status\/\d{15,21}$/.test(path);
  if (/\d{10}/.test(path)) return false;
  return (
    !!fuentePublica(valor) ||
    [
      "lupa.com.ec",
      "seguridaddigital.ec",
      "blog.vecertfoundation.org",
      "about.fb.com",
      "www.microsoft.com",
    ].includes(u.hostname)
  );
}
const url = z.string().max(1200).refine(publica);
const revision = {
  revisada: z.literal(true),
  fuente: url,
};
const web = z.strictObject({
  accion: z.literal("aportar"),
  ...revision,
  tema: z.enum(["brecha", "incidente", "rectificacion"]),
  desde: z
    .string()
    .regex(/^[1-9]\d{0,17}$/)
    .optional(),
});
const edicion = z.strictObject({
  ...revision,
  accion: z.enum(["alta", "modificar", "retirar", "restaurar"]),
  entidad: z.enum(["ficha", "aviso"]),
  id: slug,
  version: z.int().min(0).max(2147483646),
  motivo: z.string().trim().min(12).max(360).refine(sinContacto),
  evidencia: z.enum([
    "alerta",
    "incidente",
    "investigacion",
    "desmentido",
    "exposicion",
    "rectificacion",
  ]),
  documento: z.record(z.string(), z.unknown()).optional(),
  recuperar: z.int().positive().optional(),
});

// E-literals de PostgreSQL. Ningún identificador procede del JSON.
function literal(s) {
  if (s.includes("\0")) throw Error("Texto inválido");
  return "E'" + s.replaceAll("\\", "\\\\").replaceAll("'", "''") + "'";
}
const json = (o) => literal(JSON.stringify(o)) + "::jsonb";
const registros = `select id,ficha doc from casos union all select id,aviso from incidentes`;
const historial = `select id,coalesce(v->'ficha',v->'aviso') doc from bitacora_editorial
  cross join lateral (values(anterior),(actual)) as guardado(v) where v is not null`;
function aporte(b) {
  const f = literal(b.fuente);
  const origen = literal(
    "Web · " +
      b.tema +
      " · " +
      new URL(b.fuente).hostname +
      (b.desde ? " · RSS #" + b.desde : ""),
  );
  const previo = b.desde
    ? `update aportes set revisado=true where id=${b.desde}
    and origen like 'Google News · %' and not revisado returning id`
    : "select 1";
  return `with previo as (${previo}), usados as (
    select url from aportes union all
    select f->>'url' from (${registros} union all ${historial}) r,jsonb_array_elements(doc->'fuentes') f
  ) insert into aportes(url,origen)
    select ${f},${origen} from previo
    where not exists(select 1 from usados where clave_editorial(url)=clave_editorial(${f}))
    on conflict do nothing returning id,origen`;
}
function validar(b) {
  const { accion, documento, entidad, evidencia } = b;
  if (
    (accion === "alta") !== (b.version === 0) ||
    (accion === "restaurar") !== (b.recuperar !== undefined) ||
    (accion === "retirar") !== (documento === undefined)
  )
    throw Error("Operación incompleta");
  if (accion === "retirar") return;
  const c =
    entidad === "aviso"
      ? avisoSchema.parse(documento)
      : ficha.parse({ ...documento, revision: diasEC() });
  if (
    c.id !== b.id ||
    !c.fuentes.some((f) => f.url === b.fuente) ||
    !c.fuentes.every((f) => publica(f.url)) ||
    new Set(c.fuentes.map((f) => clave(f.url))).size !== c.fuentes.length
  )
    throw Error(
      "Comprueba el identificador, las fuentes públicas y sus duplicados",
    );
  // Los enlaces se admiten exclusivamente en fuentes y referencias validadas.
  JSON.stringify(c, (k, v) => {
    if (
      typeof v === "string" &&
      !c.fuentes.some((f) => f.url === v) &&
      /https?:|[\w.+-]+@[\w.-]+\.\w+|\b(?:0[29]\d{8}|09\d{8}|\d{10,13})\b|[\x00-\x08\x0e-\x1f]/i.test(
        v,
      )
    )
      throw Error("Revisa los datos de contacto y los enlaces en el texto");
    return v;
  });
  if (entidad === "aviso") {
    if (
      evidencia !== (c.grupo === "revision" ? "alerta" : "incidente") ||
      (c.grupo === "revision" && c.riesgo)
    )
      throw Error(
        "Una alerta sin confirmar no acredita gravedad ni exposición",
      );
  } else {
    const nivel = {
      documentada: "exposicion",
      en_investigacion: "investigacion",
      descartada_por_entidad: "desmentido",
      sin_confirmar:
        c.incidente.estado === "confirmado" ? "incidente" : "alerta",
    }[c.filtracion];
    if (
      nivel !== evidencia ||
      (nivel === "exposicion" && c.incidente.estado !== "confirmado")
    )
      throw Error("La clasificación no corresponde a la evidencia");
  }
  return c;
}
export function preparar(input) {
  const inicio = ["set local lock_timeout='3s'"];
  if (input?.accion === "aportar")
    return [
      ...inicio,
      "lock table aportes in share row exclusive mode",
      aporte(web.parse(input)),
    ];
  const b = edicion.parse(input);
  const doc = validar(b);
  const [tabla, campo, otra] =
    b.entidad === "ficha"
      ? ["casos", "ficha", "incidentes"]
      : ["incidentes", "aviso", "casos"];
  const id = literal(b.id),
    alta = b.accion === "alta",
    retiro = b.accion === "retirar",
    restaurar = b.accion === "restaurar";
  const contexto = {
    origen: "bot",
    accion: b.accion,
    motivo: b.motivo,
    fuente: b.fuente,
    evidencia: b.evidencia,
    recuperar: b.recuperar,
  };
  const pasos = [
    ...inicio,
    "lock table casos, incidentes in share row exclusive mode",
    `select set_config('filtraciones.contexto',${literal(JSON.stringify(contexto))},true) is not null as listo`,
  ];
  const distinto =
    retiro && b.entidad === "aviso"
      ? "true"
      : `not exists (select 1 from ${otra} where id=${id}${alta ? "" : " and visible"})`;
  // Las altas tampoco pueden reutilizar la identidad o las fuentes de un retiro.
  const unico = `not exists (select 1 from (${registros} union all ${historial}) r
    where r.id<>${id} and (
      (lower(trim(doc->>'nombre'))=lower(trim(d->>'nombre')) and coalesce(doc->>'fecha',doc->>'dia')=coalesce(d->>'fecha',d->>'dia'))
      or exists(select 1 from jsonb_array_elements(doc->'fuentes') a,jsonb_array_elements(d->'fuentes') b
        where clave_editorial(a->>'url')=clave_editorial(b->>'url'))))`;
  const original = restaurar
    ? `and exists(select 1 from bitacora_editorial,
    lateral (values(anterior),(actual)) as guardado(v) where entidad='${tabla}' and id=${id}
    and (v->>'version')::int=${b.recuperar} and (v->>'visible')::boolean
    and ((v->'${campo}') - 'revision')=(d - 'revision'))`
    : "";
  const sentencia = alta
    ? `insert into ${tabla}(id,${campo},visible) select ${id},d,true from entrada where ${distinto} and ${unico}
      on conflict do nothing`
    : `update ${tabla} set ${campo}=${retiro ? campo : "d"},visible=${!retiro},version=version+1,actualizado=now()
    from entrada where id=${id} and version=${b.version} ${restaurar ? "" : "and visible"}
    ${b.accion === "modificar" ? `and (${campo} - 'revision')<>(d - 'revision')` : ""}
    and ${distinto} ${retiro ? "" : "and " + unico} ${original}`;
  // Una instalación incompleta nunca debe permitir un cambio sin historial.
  const trigger = tabla === "casos" ? "auditar_caso" : "auditar_aviso";
  return [
    ...pasos,
    `with entrada as (select ${json(doc ?? null)} d where exists(
    select 1 from pg_trigger where tgrelid='${tabla}'::regclass and tgname='${trigger}'
      and tgenabled in ('O','A') and tgfoid='registrar_edicion()'::regprocedure
  )) ${sentencia} returning id,version,visible`,
  ];
}
