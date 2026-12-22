import { createFileRoute } from "@tanstack/react-router";
import { SITE_URL } from "@/components/site/head";
import { projects } from "@/lib/projects-data";

/** Built from the project data, so a new product is listed the moment it is added. */
export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: () => {
        const paths = [
          "/",
          "/projects",
          ...projects.map((p) => `/projects/${p.slug}`),
          "/founders",
          "/contact",
          "/privacy",
        ];
        const urls = paths.map((p) => `  <url><loc>${SITE_URL}${p}</loc></url>`).join("\n");
        return new Response(
          `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
          { headers: { "content-type": "application/xml; charset=utf-8" } },
        );
      },
    },
  },
});
