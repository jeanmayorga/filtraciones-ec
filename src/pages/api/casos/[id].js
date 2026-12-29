import { fichas } from "../../../../lib/store.mjs";
import { api } from "../../../../lib/server.mjs";
export async function GET({ params }) {
  const { id } = params,
    c = (await fichas()).find((x) => x.id === id);
  return c ? api(c) : api({ error: "Caso no encontrado" }, 404);
}
