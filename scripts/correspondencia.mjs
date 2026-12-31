import { prepararCorrespondencia } from "../lib/operaciones-correspondencia.mjs";
import inicial from "../lib/correspondencia-inicial.json" with { type: "json" };

try {
  const modo = Bun.argv[2];
  let sql_statements;
  if (modo === "--migracion") {
    const archivo = await Bun.file(
      new URL("./correspondencia.sql", import.meta.url),
    ).text();
    sql_statements = archivo.trim().split(/;\n\n/);
  } else if (modo === "--inicial") {
    sql_statements = inicial.flatMap((documento) =>
      prepararCorrespondencia({
        accion: "alta",
        version: 0,
        revisada: true,
        documento,
      }),
    );
    // Bloquear la transacción completa si falta algún alta o colisionó su ID.
    // Comparar con la primera versión permite repetir sin deshacer retiros.
    const lote = JSON.stringify(inicial).replaceAll("'", "''");
    sql_statements.push(`do $carga$
      begin
        if exists (
          select 1 from jsonb_array_elements('${lote}'::jsonb) as d(doc)
          where not exists (select 1 from historial_correspondencia h
            where h.id=(d.doc->>'id')::int and h.version=1 and h.documento=d.doc)
        ) then raise exception 'Carga de correspondencia incompleta';
        end if;
      end $carga$`);
  } else {
    const entrada = await Bun.stdin.text();
    if (modo || Buffer.byteLength(entrada) > 48000) throw Error();
    sql_statements = prepararCorrespondencia(JSON.parse(entrada));
  }
  console.log(JSON.stringify({ sql_statements }));
} catch {
  console.error(
    "Operación rechazada. Comprueba la versión pública, la autorización y los campos permitidos.",
  );
  process.exitCode = 1;
}
