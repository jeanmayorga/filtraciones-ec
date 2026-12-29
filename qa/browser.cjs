const { chromium } = require("playwright"),
  { AxeBuilder } = require("@axe-core/playwright"),
  assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_BIN || undefined,
  });
  try {
    const ctx = await browser.newContext({
        baseURL: process.env.URL || "http://127.0.0.1:3000",
        bypassCSP: true,
      }),
      page = await ctx.newPage();
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message.slice(0, 150)));
    async function go(path) {
      let r = await page.goto(path);
      assert.equal(r.status(), 200, path);
      await page.waitForTimeout(300);
    }
    const get = async (path) => {
      let r = await ctx.request.get(path);
      assert.equal(r.status(), 200, path);
      return r;
    };
    const post = async (path, data, status) => {
      let r = await ctx.request.post(path, { data });
      assert.equal(r.status(), status, path);
      return r;
    };
    assert.equal((await ctx.request.get("/cronologia")).status(), 404);
    for (let path of [
      "/",
      "/filtraciones",
      "/casos/registro-civil-2026",
      "/casos/registro-civil-diciembre-2026",
      "/casos/nestle-ecuador-2026",
      "/casos/registro-civil-guayaquil-2026",
      "/empresas",
      "/empresas/nestle-ecuador",
      "/instituciones",
      "/estadisticas",
      "/guias",
      "/criterios",
      "/reportar",
      "/editor",
      "/conectar",
      "/datos",
      "/derechos",
      "/instituciones/registro-civil",
      "/guias/biometria",
    ]) {
      await go(path);
      let issues = (
        await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21aa", "best-practice"])
          .analyze()
      ).violations;
      console.log(
        path,
        issues.map((x) => [
          x.id,
          x.nodes.map((y) => y.target.join(" ")).slice(0, 3),
        ]),
      );
      assert.equal(issues.length, 0, path);
      for (let width of [320, 375, 768, 1000, 1370]) {
        await page.setViewportSize({ width, height: 820 });
        assert.ok(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth + 1,
          ),
          path + " " + width,
        );
      }
    }
    await page.setViewportSize({ width: 390, height: 810 });
    await go("/");
    let search = page.getByRole("searchbox"),
      cases = page.locator(".grid.item");
    assert.equal(await cases.count(), 10);
    const all = (await (await get("/api/casos")).json()).casos;
    const { diasEC } = await import("../lib/shared.mjs");
    const { incidentesRecientes } = await import("../lib/avisos.mjs");
    const avisos = (await (await get("/api/casos?categoria=incidente")).json()).casos;
    const recientes = incidentesRecientes(avisos, diasEC(), 30).map((a) => a.href);
    assert.deepEqual(
      await page
        .locator(".grave")
        .evaluateAll((cards) => cards.map((card) => card.getAttribute("href"))),
      recientes,
    );
    await page.getByRole("button", { name: "Menú", exact: true }).click();
    await page
      .getByRole("dialog")
      .getByRole("link", { name: "Instituciones" })
      .waitFor();
    await page.keyboard.press("Escape");
    await page
      .getByRole("link", { name: "Ver todas las filtraciones" })
      .click();
    await page.waitForURL("**/filtraciones");
    assert.equal(await cases.count(), all.length);
    assert.equal(await page.locator(".portada").count(), 0);
    await cases.last().scrollIntoViewIfNeeded();
    await page.getByRole("button", { name: "Filtros", exact: true }).click();
    await page.waitForFunction(
      () =>
        document.querySelector("#caseFilters").getBoundingClientRect().top >= 0,
    );
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    );
    await page
      .getByRole("button", { name: /Documentadas/ })
      .first()
      .click();
    const documented = all.filter((c) => c.filtracion === "documentada").length;
    assert.equal(await cases.count(), documented);
    await page.getByRole("button", { name: /Aclaraciones/ }).click();
    assert.equal(await cases.count(), 4);
    await page.getByRole("button", { name: /Sin confirmar/ }).click();
    assert.equal(await cases.count(), 13);
    await page.getByRole("button", { name: /En investigación/ }).click();
    assert.equal(await cases.count(), 1);
    assert.ok((await cases.first().innerText()).includes("Confirmado"));
    await page
      .getByLabel("Incidente", { exact: true })
      .selectOption("sin_confirmar");
    assert.equal(await cases.count(), 0);
    await page.getByText("Limpiar filtros").click();
    await page
      .getByLabel("Incidente", { exact: true })
      .selectOption("confirmado");
    assert.equal(await cases.count(), 13);
    await page.getByLabel("Incidente", { exact: true }).selectOption("");
    await search.fill("asdfaZZ");
    await page.getByText("Limpiar filtros").click();
    await page
      .getByLabel("Todos los años", { exact: true })
      .selectOption("2026");
    await page
      .getByLabel("Gravedad potencial", { exact: true })
      .selectOption("critico");
    await search.fill("registro civil");
    assert.equal(await cases.count(), 2);
    await search.fill("registro civil imágenes cédula mayo");
    assert.equal(await cases.count(), 1);
    let [d] = await Promise.all([
      page.waitForEvent("download"),
      page.getByText("Descargar CSV").click(),
    ]);
    assert.equal(
      require("fs")
        .readFileSync(await d.path(), "utf8")
        .trim()
        .split("\n").length,
      2,
    );
    await cases.first().click();
    await page.waitForURL("**/casos/registro-civil-2026");
    assert.equal(await page.locator(".severity .risk").innerText(), "Crítica");
    await page.locator('a[href^="/reportar?caso"]').click();
    await page.waitForURL("**/reportar?caso=*");
    await page.waitForFunction(
      () =>
        document.querySelector("form select")?.value === "registro-civil-2026",
    );
    await page.locator("input[type=url]").fill("https://example.org/invalid");
    await page.locator("form button").click();
    await page.locator("form .notice").waitFor();
    await go("/filtraciones");
    const tabs = page.getByRole("navigation", { name: "Explorar" });
    await tabs.getByText("Empresas").click();
    await page.waitForURL("**/empresas");
    await page.getByRole("searchbox").fill("nestle");
    await page.locator(".orgRow a").click();
    await page.waitForURL("**/empresas/nestle-ecuador");
    await page
      .getByText("Todas las empresas", { exact: false })
      .first()
      .click();
    await tabs.getByText("Instituciones").click();
    await page.waitForURL("**/instituciones");
    await page.getByLabel("Guardar Registro Civil").first().click();
    await page.reload();
    await page.getByText("Guardadas (1)").click();
    assert.equal(await page.locator(".orgRow").count(), 1);
    assert.equal(
      (await (await get("/api/casos?estado=documentada")).json()).total,
      documented,
    );
    assert.equal((await ctx.request.get("/api/cron")).status(), 401);
    await post("/api/editor", { accion: "leer" }, 401);
    await post("/api/reportes", { url: "https://example.com/fake" }, 400);
    let m = await post(
      "/api/mcp",
      {
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: { name: "buscar_casos", arguments: { estado: "documentada" } },
      },
      200,
    );
    assert.equal(
      JSON.parse((await m.json()).result.content[0].text).length,
      documented,
    );
    for (let url of [
      "/sitemap.xml",
      "/robots.txt",
      "/feed.xml",
      "/portada.png",
      "/api/casos/registro-civil-2026",
    ])
      await get(url);
    const sitemap = await (await get("/sitemap.xml")).text();
    assert.ok(sitemap.includes("/filtraciones</loc>"));
    assert.ok(sitemap.includes("/criterios</loc>"));
    for (const [oldPath, destination] of [
      ["/metodologia", "/criterios"],
      ["/privacidad", "/criterios"],
      ["/orientacion", "/guias"],
    ]) {
      assert.ok(!sitemap.includes(oldPath + "</loc>"));
      const response = await ctx.request.get(oldPath, { maxRedirects: 0 });
      assert.equal(response.status(), 308);
      assert.equal(new URL(response.headers().location, page.url()).pathname, destination);
    }
    assert.equal(all.length, 26);
    for (const c of all) {
      const path = "/casos/" + c.id;
      assert.ok(sitemap.includes(path + "</loc>"), path);
      const html = await (await get(path)).text();
      assert.ok(
        html.includes('rel="canonical"') &&
          html.includes("application/ld+json"),
        path,
      );
      const item = await (await get("/api" + path)).json();
      assert.equal(item.estado, c.estado);
      assert.equal(item.filtracion, c.filtracion);
      assert.deepEqual(item.incidente, c.incidente);
      assert.deepEqual(item.personasAfectadas, c.personasAfectadas);
      assert.ok(
        html.includes("Personas afectadas") &&
          html.includes("Filtración de datos") &&
          html.includes('class="verification"'),
      );
      if (c.id === "registro-civil-diciembre-2026")
        assert.ok(
          html.includes("Por determinar") && html.includes("En investigación"),
        );
    }
    assert.equal(
      (
        await (
          await get(
            "/api/casos?incidente=confirmado&filtracion=en_investigacion",
          )
        ).json()
      ).total,
      1,
    );
    assert.match(
      await (await get("/api/casos?formato=csv")).text(),
      /Por determinar/,
    );
    assert.match(
      await (await get("/feed.xml")).text(),
      /Ciberataque · Confirmado \/ Filtración de datos · En investigación/,
    );
    assert.deepEqual(errors, []);
    console.log(
      "QA OK: search, tabs, filters, downloads, navigation, form validation, favorites, REST, MCP, auth, SEO",
    );
  } finally {
    await browser.close();
  }
})();
