import { NextResponse } from "next/server";
import { brands } from "@/data/brands";
import { products } from "@/lib/products";
import { servicePages } from "@/lib/services";
import { siteConfig } from "@/lib/site-config";

const routes = [
  "/",
  "/about",
  "/contact",
  "/dea",
  "/products",
  ...products.map((product) => `/products/${product.slug}`),
  "/brands",
  ...brands.map((brand) => `/brands/${brand.slug}`),
  "/services",
  ...servicePages.map((service) => `/services/${service.slug}`),
];

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function GET() {
  const baseUrl = siteConfig.siteUrl.replace(/\/$/, "");
  const urlEntries = routes
    .map((route) => {
      const loc = escapeXml(`${baseUrl}${route}`);
      return `  <url>\n    <loc>${loc}</loc>\n    <changefreq>weekly</changefreq>\n    <priority>${route === "/" ? "1.0" : "0.7"}</priority>\n  </url>`;
    })
    .join("\n");

  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlEntries}\n</urlset>`;

  return new NextResponse(sitemap, {
    headers: {
      "Content-Type": "application/xml; charset=UTF-8",
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
    },
  });
}
