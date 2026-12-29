// Local SSR build with VERCEL_ENV=production,
// a dummy DATABASE_URL and a test CRON_SECRET. No requests leave localhost.
const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME_BIN });
  try {
    const ctx = await b.newContext({
      baseURL: "http://127.0.0.1:3417",
      viewport: { width: 320, height: 700 },
    });
    ctx.setDefaultTimeout(4500);
    const p = await ctx.newPage();
    const external = [];
    const hits = [];
    const pulses = [];
    await ctx.route("**/api/presencia", (route) => {
      const req = route.request();
      pulses.push({ body: req.postDataJSON(), ref: req.headers().referer });
      return route.fulfill({ json: { total: 25 } });
    });
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1:3417\/)/, (route) => {
      external.push(route.request().url());
      return route.abort();
    });
    await ctx.route("**/api/vista", (route) => {
      hits.push(route.request().postDataJSON());
      return route.fulfill({ status: 204 });
    });
    await p.context().addCookies(
      ["_ga", "_ga_TEST123456", "theme"].map((name) => ({
        name,
        value: "legacy",
        url: "http://127.0.0.1:3417/",
      })),
    );
    const start = new Date("2026-12-29T12:00:00Z");
    await p.clock.install({ time: start });
    await p.clock.pauseAt(new Date(start.getTime() + 1000));
    await p.goto("/privacidad?q=private#private", {
      referer: "https://t.co/private",
    });
    await p.waitForLoadState("networkidle");
    assert.equal(hits.length, 1);
    assert.equal(pulses.length, 1);
    assert.deepEqual(Object.keys(pulses[0].body), ["id"]);
    assert.ok(pulses[0].body.id);
    assert.equal(pulses[0].ref, undefined);
    assert.ok(!JSON.stringify(hits).includes(pulses[0].body.id));
    assert.equal(hits[0].origen, "x");
    assert.equal(hits[0].pagina, "/criterios");
    assert.ok(hits[0].sello);
    assert.ok(!JSON.stringify(hits).includes("private"));
    assert.deepEqual(
      (await p.context().cookies()).map((c) => c.name),
      ["theme"],
    );
    assert.equal(
      await p.locator("#analytics-choice, #analytics-settings").count(),
      0,
    );
    assert.equal(await p.evaluate(() => typeof window.gtag), "undefined");
    await p.clock.fastForward(30000);
    await p.reload({ waitUntil: "networkidle" });
    assert.equal(hits.length, 2);
    const tab = await ctx.newPage();
    await tab.goto("/criterios", { waitUntil: "networkidle" });
    assert.equal(hits.length, 3);
    await p.clock.fastForward(29000);
    assert.equal(pulses.length, 1);
    const nextPulse = ctx.waitForEvent("response", (r) =>
      r.url().endsWith("/api/presencia"),
    );
    await p.clock.fastForward(1000);
    assert.equal(
      (await nextPulse).request().postDataJSON().id,
      pulses[0].body.id,
    );
    // Cualquiera de las pestañas puede enviar la señal. Esperar a que guarde
    // la respuesta antes de cerrarla o avanzar el reloj.
    await p.waitForFunction(() => {
      const saved = JSON.parse(localStorage.getItem("presencia-v1"));
      return saved?.time === Date.now() && saved.total === 25;
    });
    await tab.close();
    assert.equal(hits.length, 3);
    await p.evaluate(() => {
      Object.defineProperty(document, "visibilityState", {
        value: "hidden",
        configurable: true,
      });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await p.clock.fastForward(91000);
    assert.equal(pulses.length, 2);
    const resumed = p.waitForResponse("**/api/presencia");
    await p.evaluate(() => {
      delete document.visibilityState;
      document.dispatchEvent(new Event("visibilitychange"));
    });
    assert.notEqual(
      (await resumed).request().postDataJSON().id,
      pulses[0].body.id,
    );
    await p.clock.resume();
    await p.goto("/editor", { waitUntil: "networkidle" });
    assert.equal(hits.length, 3);
    assert.equal(pulses.length, 3);
    assert.deepEqual(external, []);
    assert.equal(
      (
        await p.request.post("/api/editor", { data: { accion: "presencia" } })
      ).status(),
      401,
    );
    assert.equal(
      (
        await p.request.post("/api/editor", { data: { accion: "vistas" } })
      ).status(),
      401,
    );
    await p.route("**/api/editor", (r) =>
      r.request().postDataJSON().accion === "presencia"
        ? r.fulfill({ json: { total: 7 } })
        : r.fulfill({
            json:
              r.request().postDataJSON().accion === "leer"
                ? { casos: [], aportes: [], monitor: null }
                : {
                    corte: "12:00",
                    totales: { cinco: 4, treinta: 12, hoy: 50, mes: 180 },
                    casos: [{ etiqueta: "/casos/ejemplo", total: 7 }],
                    origenes: [{ etiqueta: "directo", total: 23 }],
                    horas: [{ etiqueta: "01/01 12:00", total: 12 }],
                    dias: [],
                  },
          }),
    );
    await p.getByLabel("Clave de edición").fill("test");
    await p.getByText("Entrar", { exact: true }).click();
    await p.getByText("Usuarios en línea").waitFor();
    await p.locator(".presencia strong").filter({ hasText: /^7$/ }).waitFor();
    await p.getByRole("button", { name: "Estadísticas", exact: true }).click();
    await p.getByText("Directo o desconocido").waitFor();
    await p.getByText("Ver evolución por hora y día").click();
    await p.locator("details").getByText("01/01 12:00").waitFor();
    assert.equal(
      await p.locator("#vistas").evaluate((el) => el.scrollWidth <= innerWidth),
      true,
    );
    console.log("Anonymous counts, privacy and dashboard OK");
  } finally {
    await b.close();
  }
})();
