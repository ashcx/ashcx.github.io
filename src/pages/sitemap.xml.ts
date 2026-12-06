import type { APIRoute } from "astro";
import { galleryUrl, getPublishedPhotos } from "@lib/content";
import { navItems } from "@lib/site";

export const GET: APIRoute = async ({ site }) => {
  const photos = await getPublishedPhotos();
  const routes = [
    "/",
    ...navItems.flatMap((item) => (item.id === "photography" ? [item.href, ...photos.map(galleryUrl)] : [item.href]))
  ];

  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${routes
    .map((route) => `  <url><loc>${new URL(route, site)}</loc></url>`)
    .join("\n")}\n</urlset>\n`;

  return new Response(body, {
    headers: { "Content-Type": "application/xml; charset=utf-8" }
  });
};
