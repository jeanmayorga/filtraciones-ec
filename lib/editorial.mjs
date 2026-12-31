// Solo se transcribe la respuesta institucional autorizada para publicación.
const fechaConsulta = "2026-12-30";
const vecert = "https://x.com/VECERTRadar/status/2050568915185467770";
export const lupa = "https://lupa.com.ec/explicativos/filtracion-registro-civil-tips-protegerse/";
const referencias = [
  ["VECERT", "Alerta original del 2 de mayo. Documenta un anuncio, sin acreditar el origen de los datos.", vecert],
  ["Lupa", "Verificación periodística sobre los antecedentes de la alerta.", lupa],
  ["El Mercurio", "Cobertura de las denuncias difundidas en mayo.", "https://elmercurio.com.ec/nacional/2026/05/06/que-tan-seguros-estan-los-datos-personales-en-ecuador/"],
  ["Seguridad Digital EC", "Contexto técnico sobre la diferencia entre una alerta y un incidente confirmado.", "https://seguridaddigital.ec/blog/blog-0/"],
  ["SPDP", "Consulta de procedimientos sancionadores publicados. Este listado no determina el resultado de la consulta al banco.", "https://www.spdp.gob.ec/padsan/"],
].map(([medio, titulo, url]) => ({ medio, titulo, url }));

const respuestaSPDP = {
  remitente: "info@spdp.gob.ec",
  destinatario: "investigacion@filtraciones.ec",
  recibida: "2026-12-30T11:16:33-05:00",
  nota: "La SPDP explicó cómo presentar una consulta jurídica. No adjuntó los documentos solicitados ni indicó el resultado del requerimiento al banco.",
  asunto: "RE: Solicitud de acceso a información pública sobre el requerimiento al Banco de Machala de mayo de 2026",
  parrafos: [
    "Estimado ciudadano.",
    "Buenos días, para poder elevar consultas las mismas deben ser formales cumpliendo los requisitos y lineamientos que los puede encontrar en el siguiente enlace:",
    "https://www.gob.ec/spdp/tramites/atencion-consultas-ley-organica-proteccion-datos-personales-reglamento-general-demas-regulacion-expedida-institucion",
    "De este modo podrá obtener una respuesta formal y con fundamento jurídico por parte de la intendencia correspondiente.",
    "Saludos cordiales,",
    "SPDP",
  ],
};

const consultas = [
  ["SPDP", "Solicitud de información pública sobre el requerimiento y su resultado"],
  ["Banco de Machala", "Solicitud de pronunciamiento institucional"],
  ["VECERT", "Consulta sobre el origen de los datos y la verificación del reporte 5670"],
].map(([entidad, objeto]) => ({
  entidad, objeto, fecha: fechaConsulta,
  ...(entidad === "SPDP"
    ? { estado: "Respuesta recibida", respuesta: respuestaSPDP }
    : { estado: "Enviada" }),
}));

// Aplicar también a la lectura individual de Neon y a la API, sin reescribir el historial.
export function fichaEditorial(c) {
  if (!c || c.filtracion !== "sin_confirmar") return c;
  // Un incidente de disponibilidad o fraude puede tener un riesgo propio.
  if (c.id === "codigo-postal-2026" || c.incidente.estado === "confirmado")
    return { ...c, categoria: "incidente", grupo: "seguridad" };
  const alerta = {
    ...c,
    categoria: "incidente",
    grupo: "revision",
    riesgo: null,
    motivoGravedad: "Las fuentes no acreditan una exposición de datos.",
  };
  if (c.id !== "banco-de-machala-2026") return alerta;
  const fuentes = [...c.fuentes];
  for (const f of referencias)
    if (!fuentes.some((actual) => actual.url === f.url)) fuentes.push(f);
  const cronologia = [...c.cronologia];
  if (!cronologia.some((h) => h.url === vecert && h.fecha === "2026-05-02"))
    cronologia.push({
      fecha: "2026-05-02", url: vecert, roles: ["aviso"],
      hecho: "VECERT difundió un anuncio que mencionaba al banco. Su publicación no verifica la procedencia de los datos.",
    });
  return {
    ...alerta,
    ...(c.revision <= fechaConsulta && {
      titulo: "Solicitud de información de la SPDP",
      resumen: "El 6 de mayo de 2026, el intendente René Orbe explicó a La Hora que la SPDP había pedido información al Banco de Machala para determinar si hubo una vulneración. Las fuentes consultadas no confirman una filtración.",
      incidente: { ...c.incidente, tipo: "Origen de la alerta" },
    }),
    revision: c.revision < "2026-12-31" ? "2026-12-31" : c.revision,
    fuentes,
    cronologia: cronologia.sort((a, b) => a.fecha.localeCompare(b.fecha)),
    gestiones: consultas,
  };
}
