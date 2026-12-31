import { z } from "zod";
import { consulta, numero } from "./correspondencia.mjs";

const base = { revisada: z.literal(true), version: numero };
const operacion = z.discriminatedUnion("accion", [
  z.strictObject({
    ...base,
    accion: z.literal("alta"),
    version: z.literal(0),
    documento: consulta,
  }),
  z.strictObject({
    ...base,
    accion: z.literal("modificar"),
    motivo: z.enum(["entrega", "respuesta", "correccion"]),
    documento: consulta,
  }),
  z.strictObject({
    ...base,
    accion: z.literal("retirar"),
    id: numero,
    motivo: z.enum(["reserva", "correccion"]),
  }),
  z.strictObject({
    ...base,
    accion: z.literal("restaurar"),
    recuperar: numero,
    documento: consulta,
  }),
]);

// El conector ejecuta el arreglo completo en una transacción. No hay acceso de escritura web.
export function prepararCorrespondencia(entrada) {
  const op = operacion.parse(entrada);
  if (op.accion === "retirar")
    return [
      `update correspondencia set visible=false, version=version+1,
      actualizado=now(), motivo='${op.motivo}'
      where id=${op.id} and visible and version=${op.version} returning id,version,visible`,
    ];

  const { documento: c, version, accion } = op;
  const doc = `E'${JSON.stringify(c).replaceAll("\\", "\\\\").replaceAll("'", "''")}'::jsonb`;
  const datos = `with copia as (select ${doc} as doc), valida as (
    select doc from copia where not exists (
      select 1 from jsonb_array_elements_text(doc->'fichas') f(id)
      where not exists (select 1 from enlaces_correspondencia e where e.id=f.id
        and e.tipo=coalesce(doc->'tipos'->>f.id,'ficha'))
    )
  )`;
  if (accion === "alta")
    return [
      `${datos} insert into correspondencia(id,documento,motivo)
      select ${c.id},doc,'consulta' from valida on conflict do nothing returning id,version,visible`,
    ];

  const restaurar = accion === "restaurar";
  const condicion = restaurar
    ? `not c.visible and exists(select 1 from historial_correspondencia h
        where h.id=c.id and h.version=${op.recuperar} and h.visible and h.documento=v.doc)`
    : "c.visible and c.documento <> v.doc";
  return [
    `${datos} update correspondencia c set documento=v.doc,visible=true,
    motivo='${restaurar ? "restauracion" : op.motivo}',version=c.version+1,actualizado=now()
    from valida v where c.id=${c.id} and c.version=${version} and ${condicion}
    returning c.id,c.version,c.visible`,
  ];
}
