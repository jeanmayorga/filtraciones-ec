import { db, esIncidente } from "./store.mjs";
import iniciales from "./avisos-iniciales.json" with { type: "json" };

export async function avisoPublico(id, sql = process.env.DATABASE_URL && db()) {
  if (!sql) return iniciales.find((a) => a.id === id);
  const [row] = await sql`select aviso from incidentes where visible and id = ${id}`;
  return row?.aviso;
}

export async function gruposIncidentes(
  rows,
  sql = process.env.DATABASE_URL && db(),
) {
  const cortos = sql
    ? (
        await sql`select aviso from incidentes where visible order by actualizado desc,id`
      ).map((r) => r.aviso)
    : iniciales;
  const activos = cortos
    .filter((a) => !rows.some((c) => c.id === a.id))
    .map((a) => ({ ...a, detalle: "/incidente/" + a.id }));
  const completos = rows.filter(esIncidente).map((c) => ({
    id: c.id,
    riesgo: c.riesgo,
    nombre: c.nombre,
    dia: c.fecha,
    tipo: c.gestiones ? c.titulo : c.incidente.tipo,
    titular: c.titulo,
    texto: c.resumen,
    consejo: c.accion,
    sector: c.sector,
    fuentes: c.fuentes.slice(0, 2),
    detalle: "/incidente/" + c.id,
    revision: c.revision,
    filtracion: c.filtracion,
    estadoIncidente: c.incidente.estado,
    grupo: c.grupo,
  }));
  return [
    { titulo: "Seguridad y disponibilidad", clave: "seguridad" },
    { titulo: "Posibles exposiciones en revisión", clave: "revision" },
  ].map((g) => ({
    ...g,
    avisos: [...completos, ...activos]
      .filter((a) => a.grupo === g.clave)
      .sort((a, b) => b.dia.localeCompare(a.dia)),
  }));
}
export async function incidentesRegistro(rows) {
  return (await gruposIncidentes(rows)).flatMap(({ avisos }) =>
    avisos.map((a) => ({
      id: a.id,
      nombre: a.nombre,
      fecha: a.dia,
      revision: a.revision ?? a.dia,
      grupo: a.grupo,
      titulo: a.titular ?? a.tipo,
      resumen: a.texto,
      categoria: "incidente",
      sector: a.sector,
      riesgo: a.riesgo,
      incidente: { tipo: a.tipo, estado: a.estadoIncidente },
      filtracion: a.filtracion,
      datos: [],
      href: a.detalle,
    })),
  );
}

export function incidentesRecientes(avisos, hoy, dias) {
  const limite = Date.parse(hoy) - dias * 86_400_000;
  return avisos
    .filter((a) => a.fecha <= hoy && Date.parse(a.fecha) > limite)
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
}
