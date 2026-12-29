import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import evidencia from "../lib/evidencia.json" with { type: "json" };
import casos from "../data.json" with { type: "json" };
import alertas from "../lib/incidentes.json" with { type: "json" };
import avisos from "../lib/avisos-iniciales.json" with { type: "json" };

test("Cada captura pública está vinculada a una ficha y a su fuente", () => {
  const ids = new Set([...casos, ...alertas, ...avisos].map((c) => c.id));
  // Fichas públicas de producción que aún no figuran en los datos iniciales.
  for (const id of ["interlab-2026", "saludsa-diciembre-2026", "cedhu-2024"]) ids.add(id);
  const archivos = new Set();
  for (const [id, fotos] of Object.entries(evidencia)) {
    assert.ok(ids.has(id), id);
    assert.ok(fotos.length);
    for (const foto of fotos) {
      assert.match(foto.archivo, /^[a-z0-9-]+\.(png|jpeg|webp)$/);
      assert.ok(foto.width > 0 && foto.height > 0);
      assert.ok(foto.tipo && foto.alt && foto.medio);
      assert.match(foto.fecha, /^\d{4}-\d{2}(-\d{2})?$/);
      assert.equal(new URL(foto.url).protocol, "https:");
      archivos.add(foto.archivo);
    }
  }
  const publicados = readdirSync(new URL("../public/evidencia/", import.meta.url));
  assert.deepEqual(new Set(publicados), archivos);
});

test("Las capturas de X enlazan a la publicación de la cuenta citada", () => {
  const cuentas = { VECERT: "VECERTRadar", "Usuarios Digitales": "usuariosdigital" };
  for (const foto of Object.values(evidencia).flat()) {
    const url = new URL(foto.url);
    if (url.hostname !== "x.com" && !cuentas[foto.medio]) continue;
    assert.equal(url.hostname, "x.com");
    const [, cuenta, ruta, id] = url.pathname.split("/");
    assert.equal(cuenta, cuentas[foto.medio]);
    assert.equal(ruta, "status");
    assert.match(id, /^\d+$/);
  }
});
