export function meta(title, description, canonical) {
  return { title, description, canonical };
}
export const schemaGraph = (list) =>
  JSON.stringify({ "@context": "https://schema.org", "@graph": list }).replace(
    /</g,
    "\\u003c",
  );

// El requerimiento de la SPDP es el hecho documentado mientras la alerta siga abierta.
export function tituloRequerimiento(c) {
  return c.id === "banco-de-machala-2026" && c.filtracion === "sin_confirmar"
    ? "Solicitud de información de la SPDP"
    : null;
}
