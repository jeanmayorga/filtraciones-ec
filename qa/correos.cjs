const { chromium } = require("playwright");
const { AxeBuilder } = require("@axe-core/playwright");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_BIN || undefined,
  });
  try {
    const baseURL = process.env.URL || "http://localhost:4321";
    for (const width of [375, 1366]) {
      const ctx = await browser.newContext({
        baseURL,
        viewport: { width, height: 850 },
        bypassCSP: true,
      });
      const page = await ctx.newPage();
      const errors = [];
      page.on("pageerror", () => errors.push("Error de navegador"));
      await page.route("**/*", (route) => {
        const url = new URL(route.request().url());
        if (
          url.origin !== new URL(baseURL).origin ||
          route.request().method() !== "GET" ||
          url.pathname === "/api/cron"
        )
          return route.abort();
        return route.continue();
      });
      async function go(path) {
        const res = await page.goto(path);
        assert.equal(res.status(), 200, path);
        assert.ok(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          path,
        );
      }
      for (const [ruta, n] of [
        ["/incidente/banco-de-machala-2026", 4],
        ["/casos/registro-civil-diciembre-2026", 2],
        ["/incidente/agrocalidad-2026", 1],
        ["/incidente/otavalo-2026", 1],
        ["/incidente/ant-2026", 1],
        ["/casos/nestle-ecuador-2026", 0],
      ]) {
        await go(ruta);
        assert.equal(
          await page.locator('a[href="#gestiones"]').count(),
          n ? 1 : 0,
          ruta,
        );
        assert.equal(await page.locator("#gestiones .hilo").count(), n);
        if (!n) continue;
        await page.locator('a[href="#gestiones"]').click();
        await page.locator("#gestiones h2").waitFor();
        assert.equal(new URL(page.url()).hash, "#gestiones");
        const texto = await page.locator("#gestiones").innerText();
        assert.ok(!/@|https?:|Mensaje original|remitente/i.test(texto));
        if (n === 4)
          assert.equal(await page.locator("#respuesta-spdp").count(), 1);
        if (ruta.includes("ant-"))
          assert.ok(!/Pastaza|Ambato|cooperativas/.test(texto));
      }
      await go("/correspondencia");
      assert.equal(await page.locator("details").count(), 17);
      assert.equal(await page.locator('[data-estado="rebotado"]').count(), 1);
      await page.locator("summary").first().click();
      assert.ok(await page.locator("details[open] .mensaje").isVisible());
      const issues = (await new AxeBuilder({ page }).include("main").analyze())
        .violations;
      assert.deepEqual(
        issues.map((i) => i.id),
        [],
      );
      await page.locator("select[name=estado]").selectOption("respuesta");
      await page.locator("form button").click();
      await page.waitForURL("**estado=respuesta");
      assert.equal(await page.locator("details").count(), 1);
      await go("/correspondencia?consulta=10");
      assert.equal(await page.locator("details[open]").count(), 1);
      assert.equal(
        (await page.goto("/correspondencia?consulta=999999")).status(),
        404,
      );
      assert.equal(await page.locator("details").count(), 0);
      assert.deepEqual(errors, []);
      console.log("Correos y navegación OK", width);
      await ctx.close();
    }
  } finally {
    await browser.close();
  }
})();
