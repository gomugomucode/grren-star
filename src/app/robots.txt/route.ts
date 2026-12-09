import { NextResponse } from "next/server";
import { siteConfig } from "@/lib/site-config";

export function GET() {
  const sitemapUrl = `${siteConfig.siteUrl}/sitemap.xml`;
  const body = [
    "User-agent: *",
    "Allow: /",
    "Disallow: /admin",
    "Disallow: /api/",
    `Sitemap: ${sitemapUrl}`,
    `Host: ${siteConfig.siteUrl.replace(/^https?:\/\//, "")}`,
  ].join("\n");

  return new NextResponse(body, {
    headers: {
      "Content-Type": "text/plain; charset=UTF-8",
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
    },
  });
}
