import { repository } from "../../lib/shared.mjs";

// Mantener el identificador de la cuenta fuera del HTML de las consultas.
export const GET = () => Response.redirect(repository, 302);
