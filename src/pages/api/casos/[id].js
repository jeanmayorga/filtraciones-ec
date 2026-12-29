import { casos } from "../../../../lib/store.mjs";
import { api, sinRegistro } from "../../../../lib/server.mjs";
export async function GET({ params }) {
  let rows;
  try {
    rows = await casos();
  } catch {
    return sinRegistro();
  }
  const c = rows.find((x) => x.id === params.id);
  return c ? api(c) : api({ error: "Caso no encontrado" }, 404);
}
