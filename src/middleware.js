import { defineMiddleware } from "astro:middleware";
import { absolute } from "../lib/shared.mjs";
export const onRequest = defineMiddleware(
  async ({ url, redirect, request }, next) => {
    if (
      url.hostname === "brechas-ec.vercel.app" &&
      !url.pathname.startsWith("/api/")
    )
      return redirect(absolute(url.pathname + url.search), 308);
    const response = await next();
    // Solo HTML público sin filtros. El editor y las API conservan su propia política.
    const headers = response.headers;
    if (
      request.method === "GET" &&
      !url.search &&
      !url.pathname.startsWith("/api/") &&
      response.status === 200 &&
      headers.get("content-type")?.startsWith("text/html") &&
      !headers.has("cache-control") &&
      !headers.has("set-cookie")
    ) {
      headers.set("Cache-Control", "public, max-age=0, s-maxage=60");
    }
    return response;
  },
);
