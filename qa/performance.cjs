// Compilación SSR local de Astro, sin credenciales ni peticiones a producción.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_BIN,
  });
  try {
    const baseURL = process.env.URL || "http://127.0.0.1:3000";
    const page = await browser.newPage({
      baseURL,
      viewport: { width: 390, height: 844 },
    });
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const caso = "/casos/registro-civil-diciembre-2026";
    for (const path of ["/", "/filtraciones", caso, "/2026", "/guias"]) {
      const res = await page.request.get(path);
      assert.equal(res.status(), 200);
      assert.match(res.headers()["cache-control"], /s-maxage=60\b/, path);
    }
    for (const path of [
      "/editor",
      "/api/salud",
      "/filtraciones?categoria=incidente",
      "/casos/inexistente",
    ]) {
      const res = await page.request.get(path);
      assert.doesNotMatch(
        res.headers()["cache-control"] || "",
        /s-maxage/,
        path,
      );
      if (path === "/editor")
        assert.match(res.headers()["cache-control"], /no-store/);
    }

    // Simular una persona que pulsa "/" y escribe antes de recibir el JS.
    const load = Promise.withResolvers();
    await page.route("**/_astro/Registro.*.js*", async (route) => {
      await load.promise;
      await route.continue();
    });
    await page.goto("/", { waitUntil: "networkidle" });
    assert.equal(await page.locator("#registro .item").count(), 10);
    assert.equal(await page.locator("astro-island[ssr]").count(), 1);
    assert.equal(
      await page.locator('link[rel="preload"][as="font"]').count(),
      2,
    );
    assert.equal(
      await page.evaluate(
        () =>
          performance
            .getEntriesByType("resource")
            .filter((r) => r.name.includes(".woff2")).length,
      ),
      2,
    );
    await page.keyboard.press("/");
    await page.keyboard.type("nestle");
    await page.locator(".filterButton").click();
    load.resolve();
    await page.locator("#caseFilters").waitFor();
    assert.equal(await page.getByRole("searchbox").inputValue(), "nestle");
    assert.equal(await page.locator("#registro .item").count(), 1);
    assert.match(await page.locator("#registro .item").innerText(), /Nestlé/);
    await page.goto("/filtraciones?categoria=incidente");
    await page
      .locator("astro-island:not([ssr])")
      .waitFor({ state: "attached" });
    assert.equal(await page.getByLabel("Categoría").inputValue(), "incidente");

    await page.goto(caso + "?dato=privado#acciones");
    assert.equal(await page.locator("astro-island").count(), 0);
    const share = page.locator("#compartir-caso button");
    await page.evaluate(() => {
      navigator.share = async ({ url }) => {
        window.shared = url;
      };
    });
    await share.click();
    assert.equal(await page.evaluate(() => window.shared), baseURL + caso);
    await page.evaluate(() => {
      navigator.share = undefined;
      navigator.clipboard.writeText = async (url) => {
        window.copied = url;
      };
    });
    await share.click();
    await page.getByText("Enlace copiado").waitFor();
    assert.equal(await page.evaluate(() => window.copied), baseURL + caso);
    await page.evaluate(() => {
      navigator.clipboard.writeText = async () => {
        throw Error("Bloqueado");
      };
    });
    await share.click();
    assert.equal(
      await page.getByLabel("Enlace", { exact: true }).inputValue(),
      baseURL + caso,
    );
    assert.deepEqual(errors, []);
    console.log(
      "OK: caché, tipografías, búsqueda diferida, filtros y compartir",
    );
  } finally {
    await browser.close();
  }
})();
