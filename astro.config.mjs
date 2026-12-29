import { defineConfig } from "astro/config";
import vercel from "@astrojs/vercel";
import react from "@astrojs/react";
import { existsSync } from "node:fs";
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
export default defineConfig({
  output: "server",
  adapter: vercel({ maxDuration: 60 }),
  integrations: [react()],
  devToolbar: { enabled: false },
  build: { inlineStylesheets: "always" },
  vite: {
    define: {
      "process.env.SITE_URL": JSON.stringify(
        process.env.VERCEL_ENV === "production"
          ? "https://filtraciones.ec"
          : process.env.SITE_URL || "",
      ),
    },
  },
});
