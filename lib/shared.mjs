export const descripcion =
  "Consulta reportes sobre filtraciones de datos personales en Ecuador, revisa las fuentes y aprende a proteger tu información.";
export const site = (process.env.SITE_URL || "https://filtraciones.ec").replace(
  /\/$/,
  "",
);
export const repository = "https://github.com/jeanmayorga/filtraciones-ec";
export const marca = "Filtraciones EC";
export const absolute = (p) => site + p;
export const clean = (x) =>
  String(x || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
export const fecha = (s, full = false) => {
  const [y, m, d] = s.split("-");
  return (
    Number(d) +
    (full ? " de " : " ") +
    (full
      ? "enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre"
      : "ene feb mar abr may jun jul ago sep oct nov dic"
    ).split(" ")[Number(m) - 1] +
    (full ? " de " : " ") +
    y
  );
};
export const doc = (c) => c.estado === "documentada";
export const aclaracion = (c) => c.estado === "aclaracion";
export const estado = (c) =>
  doc(c) ? "Documentada" : aclaracion(c) ? "Aclaración" : "Sin confirmar";
export const incidentes = {
  confirmado: "Confirmado",
  sin_confirmar: "Sin confirmar",
  descartado_por_entidad: "Descartado por la entidad",
};
export const filtraciones = {
  documentada: "Documentada",
  en_investigacion: "En investigación",
  sin_confirmar: "Sin confirmar",
  descartada_por_entidad: "Descartada por la entidad",
};
export const grupo = (f) =>
  f === "documentada"
    ? "documentada"
    : f === "descartada_por_entidad"
      ? "aclaracion"
      : "sin_confirmar";
export const personas = (c) =>
  c.personasAfectadas.total != null
    ? c.personasAfectadas.total.toLocaleString("es-EC")
    : c.filtracion === "en_investigacion"
      ? "Por determinar"
      : doc(c)
        ? "Sin cifra pública"
        : "Sin casos verificados";
export const resumenEstados = (c) =>
  c.incidente.tipo +
  " · " +
  incidentes[c.incidente.estado] +
  " / Filtración de datos · " +
  filtraciones[c.filtracion];
export const gravedad = {
  critico: "Crítica",
  "muy alto": "Muy alta",
  alto: "Alta",
  medio: "Media",
  bajo: "Baja",
};
const escalaGravedad = Object.keys(gravedad);
export function filtrar(
  items,
  {
    q = "",
    estado = "",
    incidente = "",
    filtracion = "",
    riesgo = "",
    anio = "",
    sector = "",
    orden = "reciente",
  } = {},
) {
  const term = clean(q).split(/\s+/);
  const results = items.filter(
    (c) =>
      (!estado || c.estado === estado) &&
      (!incidente || c.incidente.estado === incidente) &&
      (!filtracion || c.filtracion === filtracion) &&
      (!riesgo || c.riesgo === riesgo) &&
      (!anio || c.fecha.startsWith(anio)) &&
      (!sector || sector === c.sector) &&
      term.every((t) =>
        clean(
          [
            c.nombre,
            c.categoria === "incidente" ? etiquetaIncidente(c) : "",
            c.sector,
            c.titulo,
            c.detalle,
            c.incidente.tipo,
            ...c.datos,
            c.resumen,
          ].join(" "),
        ).includes(t),
      ),
  );
  if (orden === "mayor" || orden === "menor") {
    const direccion = orden === "mayor" ? 1 : -1;
    return results.sort((a, b) => {
      const x = escalaGravedad.indexOf(a.riesgo);
      const y = escalaGravedad.indexOf(b.riesgo);
      if (x === y) return b.fecha.localeCompare(a.fecha);
      if (x < 0 || y < 0) return x < 0 ? 1 : -1;
      return (x - y) * direccion;
    });
  }
  return results.sort((a, b) =>
    orden === "nombre"
      ? a.nombre.localeCompare(b.nombre, "es")
      : (orden === "anterior" ? 1 : -1) * a.fecha.localeCompare(b.fecha),
  );
}
export function csv(rows, categoria = rows[0]?.categoria) {
  const quote = (x) =>
    '"' +
    String(x)
      .replace(/^[\s]*[=+@-]/, (s) => "'" + s)
      .replace(/"/g, '""') +
    '"';
  return (
    "\uFEFF" +
    (categoria === "incidente"
      ? [
          [
            "Fecha",
            "Entidad",
            "Categoría",
            "Tipo de aviso",
            "Gravedad potencial",
            "Enlace",
          ],
          ...rows.map((c) => [
            c.fecha,
            c.nombre,
            etiquetaIncidente(c),
            c.incidente.tipo,
            gravedad[c.riesgo] ?? "No determinada",
            absolute(c.href),
          ]),
        ]
      : [
          [
            "Fecha de referencia",
            "Caso",
            "Estado",
            "Datos citados",
            "Gravedad potencial",
            "Enlace",
            "Tipo de incidente",
            "Estado del incidente",
            "Filtración de datos",
            "Personas afectadas",
            "Total verificado de personas",
            "Contexto de la cifra",
            "Motivo de la gravedad",
          ],
          ...rows.map((c) => [
            c.fecha,
            c.nombre,
            estado(c),
            c.datos.join(" · "),
            gravedad[c.riesgo] ?? "Sin evaluar",
            absolute("/casos/" + c.id),
            c.incidente.tipo,
            incidentes[c.incidente.estado],
            filtraciones[c.filtracion],
            personas(c),
            c.personasAfectadas.total ?? "",
            c.personasAfectadas.nota,
            c.motivoGravedad ?? "",
          ]),
        ]
    )
      .map((row) => row.map(quote).join(","))
      .join("\r\n")
  );
}
export const ultima = (rows) =>
  rows.reduce(
    (prev, c) => (prev > c.revision ? prev : c.revision),
    "2026-12-23",
  );
export const spdp =
  "https://www.spdp.gob.ec/docs/proteccion-de-datos-personales/denuncias/como-presentar-una-denuncia/";
export const infografia =
  "https://www.ecucert.gob.ec/wp-content/uploads/2026/01/estado-de-ciber-seguridad.pdf";
export const portal = "https://www.ecucert.gob.ec/estadisticas/";
export const diasEC = () =>
  new Date(Date.now() - 5 * 3600000).toISOString().slice(0, 10);
export const entidadSlug = (nombre) =>
  clean(nombre)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
export const abierto = (c) => c.filtracion === "en_investigacion";
export function etiqueta(c, hoy = diasEC()) {
  const dias = (Date.parse(hoy) - Date.parse(c.fecha)) / 86400000;
  if (abierto(c)) return "En desarrollo";
  if (dias >= 0 && dias < 7) return "Nuevo";
  return "";
}

export function etiquetaIncidente(c) {
  if (c.grupo === "revision") return "Alerta sin verificar";
  return (c.tipo ?? c.incidente?.tipo) === "Interrupción del servicio"
    ? "Incidente de servicio"
    : "Incidente de seguridad";
}
