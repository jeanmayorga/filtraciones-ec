import { preparar } from "../lib/operaciones.mjs";
try {
  if (Bun.argv[2] === "--migracion") {
    const archivo = await Bun.file(
      new URL("./bitacora.sql", import.meta.url),
    ).text();
    const sql_statements = archivo.trim().split(/;\n\n/);
    console.log(JSON.stringify({ sql_statements }));
  } else {
    const entrada = await Bun.stdin.text();
    if (Buffer.byteLength(entrada) > 48000) throw Error();
    const sql_statements = preparar(JSON.parse(entrada));
    console.log(JSON.stringify({ sql_statements }));
  }
} catch (e) {
  console.error(
    "Operación rechazada. Revisa el JSON, la evidencia y las fuentes.",
    e.issues?.[0]?.path.join(".") ?? "",
  );
  process.exitCode = 1;
}
