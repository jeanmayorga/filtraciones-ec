import { consultar, clave } from "./monitor.mjs";
import { otros } from "./revision.mjs";
export async function scan(sql) {
  const { fuentes, propuestas } = await consultar();
  const [, , used] = await sql.transaction([
    sql`delete from limites where vence<now()`,
    sql`delete from aportes where creado<now()-interval '90 days'`,
    sql`select url from aportes union select f->>'url' as url from casos, jsonb_array_elements(ficha->'fuentes') as f union select f->>'url' from incidentes,jsonb_array_elements(aviso->'fuentes') as f`,
    sql`delete from presencia where vence <= now()`,
    sql`delete from vistas_minuto where minuto < now()-interval '32 days'`,
  ]);
  const existing = new Set([...used, ...otros].map((f) => clave(f.url)));
  const nuevas = propuestas.filter(({ url }) => !existing.has(clave(url)));
  const added = nuevas.length
    ? await sql`insert into aportes (url,origen) select url,origen from jsonb_to_recordset(${JSON.stringify(nuevas)}::jsonb) as lista(url text, origen text) on conflict do nothing returning id`
    : [];
  const resumen = {
    fuentes,
    unicos: propuestas.length,
    nuevos: added.length,
    repetidos:
      fuentes.reduce((n, f) => n + (f.detectados ?? 0), 0) - added.length,
    disponibles: fuentes.filter((f) => f.detectados !== null).length,
    fecha: new Date().toISOString(),
  };
  await sql`insert into monitor_estado (id,resumen) values(1,${JSON.stringify(resumen)}::jsonb) on conflict (id) do update set resumen=excluded.resumen`;
  console.info("Revisión de titulares", fuentes);
  return resumen;
}
