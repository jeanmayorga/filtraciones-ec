// Empaqueta los originales sin depender de Chromium durante el despliegue.
import { chromium } from "playwright";
import { readFile, writeFile } from "node:fs/promises";
import { logos } from "../lib/logos.mjs";

const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
});
try {
  const page = await browser.newPage();
  const images = await Promise.all(
    Object.values(logos).map(async (file) => {
      const data = await readFile(
        new URL("../public/logos/" + file, import.meta.url),
      );
      const type = file.endsWith(".ico") ? "x-icon" : file.split(".").pop();
      return "data:image/" + type + ";base64," + data.toString("base64");
    }),
  );
  const sheet = await page.evaluate(async (images) => {
    const canvas = document.createElement("canvas");
    const size = 88; // Hasta 44 px a doble densidad en las fichas.
    canvas.width = size;
    canvas.height = size * images.length;
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingQuality = "high";
    for (const [i, src] of images.entries()) {
      const img = new Image();
      img.src = src;
      await img.decode();
      const scale = size / Math.max(img.width, img.height);
      const w = img.width * scale,
        h = img.height * scale;
      ctx.drawImage(img, (size - w) / 2, i * size + (size - h) / 2, w, h);
    }
    return canvas.toDataURL("image/webp", 0.88).split(",")[1];
  }, images);
  await writeFile(
    new URL("../src/assets/entidades.webp", import.meta.url),
    Buffer.from(sheet, "base64"),
  );
} finally {
  await browser.close();
}
