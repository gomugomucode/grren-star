/**
 * @jest-environment node
 */
jest.mock("../../components/SmoothScroll", () => ({
  __esModule: true,
  default: ({ children }: { children: unknown }) => children,
}));

import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import nextConfig from "../../../next.config";
import { GET as getAsset } from "@/app/api/assets/[...slug]/route";
import { POST as postChat } from "@/app/api/chat/route";
import { POST as postLead } from "@/app/api/leads/route";
import { POST as postRfq } from "@/app/api/rfq/route";
import { GET as getRobots } from "@/app/robots.txt/route";
import { GET as getSitemap } from "@/app/sitemap.xml/route";
import { metadata as adminLoginMeta } from "@/app/admin/login/page";
import { metadata as adminDashboardMeta } from "@/app/admin/page";
import { metadata as rootMeta } from "@/app/layout";
import { metadata as aboutMeta } from "@/app/about/page";
import { metadata as contactMeta } from "@/app/contact/page";
import { metadata as productsMeta } from "@/app/products/page";
import { deaData } from "@/data/dea";
import { resetAllRateLimits } from "@/lib/rate-limit";
import {
  createSignedAssetUrl,
  isAssetSigningConfigured,
  resolvePrivateAssetPath,
  verifySignedAssetParams,
} from "@/lib/signed-assets";

describe("Website content protection, anti-scraping, and asset security", () => {
  const originalEnv = { ...process.env };
  const originalFetch = global.fetch;
  let warnSpy: jest.SpyInstance;
  let errSpy: jest.SpyInstance;

  beforeEach(() => {
    resetAllRateLimits();
    process.env = {
      ...originalEnv,
      ASSET_SIGNING_SECRET: "9vK$2mQ8xR4pZ7wN1cB6tH3jL5yD8fG0!",
    };
    delete process.env.TURNSTILE_SECRET_KEY;
    delete process.env.GEMINI_API_KEY;
    warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});
    errSpy = jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    global.fetch = originalFetch;
    warnSpy.mockRestore();
    errSpy.mockRestore();
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it("enforces HMAC-signed expiring URLs, blocks traversal/tampering, and serves legitimate private originals", async () => {
    // Reject path traversal and unsupported file types
    expect(resolvePrivateAssetPath(["..", "package.json"]).ok).toBe(false);
    expect(resolvePrivateAssetPath(["dea", ".env"]).ok).toBe(false);
    expect(resolvePrivateAssetPath(["dea", "script.js"]).ok).toBe(false);

    // Unsigned request fails with 403
    const unsignedRes = await getAsset(
      new Request("http://localhost:3000/api/assets/dea/dea-motor.png"),
      { params: Promise.resolve({ slug: ["dea", "dea-motor.png"] }) }
    );
    expect(unsignedRes.status).toBe(403);
    expect(unsignedRes.headers.get("x-robots-tag")).toContain("noindex");

    // Path traversal slug returns 400
    const traversalRes = await getAsset(
      new Request("http://localhost:3000/api/assets/../package.json"),
      { params: Promise.resolve({ slug: ["..", "package.json"] }) }
    );
    expect(traversalRes.status).toBe(400);

    // Tampered signature / cross-asset replay fails with 403
    const nowSec = 1_700_000_000;
    const signedForMotor = createSignedAssetUrl("dea/dea-motor.png", 120, nowSec);
    expect(signedForMotor).toBeTruthy();
    const parsedMotorUrl = new URL(`http://localhost:3000${signedForMotor}`);

    const crossAssetCheck = verifySignedAssetParams({
      normalizedPath: "dea/dea-dimensions.jpg",
      expParam: parsedMotorUrl.searchParams.get("exp"),
      sigParam: parsedMotorUrl.searchParams.get("sig"),
      nowSec: nowSec + 10,
    });
    expect(crossAssetCheck).toEqual({ valid: false, reason: "invalid" });

    // Expired token check fails with "expired" and HTTP 403
    const expiredUrl = createSignedAssetUrl("dea/dea-motor.png", 10, Math.floor(Date.now() / 1000) - 60);
    const expiredRes = await getAsset(
      new Request(`http://localhost:3000${expiredUrl}`, {
        headers: { "x-vercel-forwarded-for": "198.51.100.10" },
      }),
      { params: Promise.resolve({ slug: ["dea", "dea-motor.png"] }) }
    );
    expect(expiredRes.status).toBe(403);

    // Missing ASSET_SIGNING_SECRET fails closed with 503 even if ADMIN_SESSION_SECRET is set
    delete process.env.ASSET_SIGNING_SECRET;
    process.env.ADMIN_SESSION_SECRET = "9vK$2mQ8xR4pZ7wN1cB6tH3jL5yD8fG0!";
    expect(isAssetSigningConfigured()).toBe(false);
    expect(createSignedAssetUrl("dea/dea-motor.png", 120)).toBeNull();
    const unconfiguredRes = await getAsset(
      new Request(`http://localhost:3000${signedForMotor}`, {
        headers: { "x-vercel-forwarded-for": "198.51.100.11" },
      }),
      { params: Promise.resolve({ slug: ["dea", "dea-motor.png"] }) }
    );
    expect(unconfiguredRes.status).toBe(503);

    // Weak/placeholder ASSET_SIGNING_SECRET fails closed in production
    Object.defineProperty(process.env, "NODE_ENV", {
      value: "production",
      configurable: true,
    });
    process.env.ASSET_SIGNING_SECRET = "change-me-asset-signing-secret-123456";
    expect(isAssetSigningConfigured()).toBe(false);
    expect(createSignedAssetUrl("dea/dea-motor.png", 120)).toBeNull();
    Object.defineProperty(process.env, "NODE_ENV", {
      value: "test",
      configurable: true,
    });

    // Valid signed URL serves real file bytes with security headers
    process.env.ASSET_SIGNING_SECRET = "9vK$2mQ8xR4pZ7wN1cB6tH3jL5yD8fG0!";
    const liveSigned = createSignedAssetUrl("dea/dea-motor.png", 120);
    const okRes = await getAsset(
      new Request(`http://localhost:3000${liveSigned}`, {
        headers: { "x-vercel-forwarded-for": "198.51.100.12" },
      }),
      { params: Promise.resolve({ slug: ["dea", "dea-motor.png"] }) }
    );
    expect(okRes.status).toBe(200);
    expect(okRes.headers.get("content-type")).toBe("image/png");
    expect(okRes.headers.get("x-content-type-options")).toBe("nosniff");
    expect(okRes.headers.get("x-robots-tag")).toBe("noindex, nofollow, noarchive");
    const bytes = await okRes.arrayBuffer();
    expect(bytes.byteLength).toBeGreaterThan(10_000);
  });

  it("rate-limits /api/assets delivery and blocks sustained /api/chat scraping bursts", async () => {
    const validPath = createSignedAssetUrl("dea/dea-motor.png", 120);
    for (let i = 0; i < 60; i += 1) {
      const r = await getAsset(
        new Request(`http://localhost:3000${validPath}`, {
          headers: { "x-vercel-forwarded-for": "198.51.100.25" },
        }),
        { params: Promise.resolve({ slug: ["dea", "dea-motor.png"] }) }
      );
      expect(r.status).toBe(200);
    }

    const throttledAsset = await getAsset(
      new Request(`http://localhost:3000${validPath}`, {
        headers: { "x-vercel-forwarded-for": "198.51.100.25" },
      }),
      { params: Promise.resolve({ slug: ["dea", "dea-motor.png"] }) }
    );
    expect(throttledAsset.status).toBe(429);
    expect(throttledAsset.headers.get("retry-after")).toBeTruthy();

    // /api/chat burst protection triggers 429 cleanly after 20 requests
    for (let i = 0; i < 20; i += 1) {
      const chatRes = await postChat(
        new Request("http://localhost:3000/api/chat", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-vercel-forwarded-for": "198.51.100.26",
          },
          body: JSON.stringify({ q: "help" }),
        })
      );
      expect(chatRes.status).toBe(200);
      expect(chatRes.headers.get("x-robots-tag")).toContain("noindex");
    }

    const throttledChat = await postChat(
      new Request("http://localhost:3000/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-vercel-forwarded-for": "198.51.100.26",
        },
        body: JSON.stringify({ q: "help" }),
      })
    );
    expect(throttledChat.status).toBe(429);
    expect(throttledChat.headers.get("retry-after")).toBeTruthy();
  });

  it("rejects oversized JSON request bodies with 413 on chat, leads, and rfq endpoints", async () => {
    const oversizedChat = await postChat(
      new Request("http://localhost:3000/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-vercel-forwarded-for": "198.51.100.30",
        },
        body: JSON.stringify({ q: "x".repeat(9000) }),
      })
    );
    expect(oversizedChat.status).toBe(413);

    const oversizedLead = await postLead(
      new Request("http://localhost:3000/api/leads", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-vercel-forwarded-for": "198.51.100.31",
        },
        body: JSON.stringify({
          name: "A",
          message: "x".repeat(17_000),
        }),
      })
    );
    expect(oversizedLead.status).toBe(413);

    const oversizedRfq = await postRfq(
      new Request("http://localhost:3000/api/rfq", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-vercel-forwarded-for": "198.51.100.32",
        },
        body: JSON.stringify({
          name: "A",
          message: "x".repeat(17_000),
        }),
      })
    );
    expect(oversizedRfq.status).toBe(413);
  });

  it("enforces optional Cloudflare Turnstile verification when TURNSTILE_SECRET_KEY is configured", async () => {
    process.env.TURNSTILE_SECRET_KEY = "turnstile-secret-key";

    const missingTokenRes = await postLead(
      new Request("http://localhost:3000/api/leads", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-vercel-forwarded-for": "198.51.100.40",
        },
        body: JSON.stringify({
          name: "Hari Sharma",
          email: "hari@example.com",
          phone: "+977 9840913391",
          businessType: "Sliding Gate",
          message: "Need gate pricing details",
        }),
      })
    );
    expect(missingTokenRes.status).toBe(403);

    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: false }),
    }) as unknown as typeof fetch;

    const rejectedTokenRes = await postLead(
      new Request("http://localhost:3000/api/leads", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-vercel-forwarded-for": "198.51.100.41",
        },
        body: JSON.stringify({
          name: "Hari Sharma",
          email: "hari@example.com",
          phone: "+977 9840913391",
          businessType: "Sliding Gate",
          message: "Need gate pricing details",
          turnstileToken: "bad-token",
        }),
      })
    );
    expect(rejectedTokenRes.status).toBe(403);
  });

  it("keeps full product/service catalog modules out of client components and strips EXIF/XMP/IPTC from public images", async () => {
    const clientComponents = [
      "src/components/ChatWidget.tsx",
      "src/components/Products.tsx",
      "src/components/ServiceHighlights.tsx",
    ];
    for (const relPath of clientComponents) {
      const content = fs.readFileSync(path.resolve(process.cwd(), relPath), "utf8");
      expect(content).not.toMatch(/@\/lib\/products|@\/lib\/services/);
    }

    // Stray files removed and private originals stored outside public/
    expect(fs.existsSync(path.resolve(process.cwd(), "public/desktop.ini"))).toBe(false);
    expect(fs.existsSync(path.resolve(process.cwd(), "public/file.svg"))).toBe(false);
    expect(fs.existsSync(path.resolve(process.cwd(), "public/top_icon.jpeg"))).toBe(false);
    expect(
      fs.existsSync(path.resolve(process.cwd(), "assets/private/dea/dea-motor.png"))
    ).toBe(true);
    expect(
      fs.existsSync(path.resolve(process.cwd(), deaData.logo.src.replace(/^\//, "public/")))
    ).toBe(true);

    // Protected DEA diagrams live only in assets/private/ with zero duplicates under public/dea/
    const protectedDeaPaths = [
      deaData.productImage.privatePath,
      ...deaData.diagrams.map((d) => d.privatePath),
    ];
    for (const relPath of protectedDeaPaths) {
      expect(
        fs.existsSync(path.resolve(process.cwd(), "assets/private", relPath))
      ).toBe(true);
      expect(
        fs.existsSync(path.resolve(process.cwd(), "public", relPath))
      ).toBe(false);
    }

    // Every raster image under public/ has EXIF/XMP/IPTC metadata stripped
    const publicDir = path.resolve(process.cwd(), "public");
    const stack = [publicDir];
    while (stack.length > 0) {
      const dir = stack.pop()!;
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          stack.push(full);
        } else if (/\.(jpg|jpeg|png|webp)$/i.test(entry.name)) {
          const meta = await sharp(full).metadata();
          expect(Boolean(meta.exif)).toBe(false);
          expect(Boolean(meta.xmp)).toBe(false);
          expect(Boolean(meta.iptc)).toBe(false);
        }
      }
    }
  });

  it("verifies sitemap.xml, robots.txt, per-page canonicals, noindex on admin/api, and disabled browser source maps", async () => {
    expect(nextConfig.poweredByHeader).toBe(false);
    expect(nextConfig.productionBrowserSourceMaps).toBe(false);

    const headerRules = await nextConfig.headers!();
    const globalRule = headerRules.find((r) => r.source === "/(.*)");
    const cspReportOnly = globalRule?.headers.find(
      (h) => h.key === "Content-Security-Policy-Report-Only"
    );
    expect(cspReportOnly?.value).toContain("script-src 'self' https://challenges.cloudflare.com");
    expect(cspReportOnly?.value).not.toContain("'unsafe-eval'");
    expect(cspReportOnly?.value).not.toMatch(/script-src[^;]*'unsafe-inline'/);
    expect(nextConfig.outputFileTracingIncludes).toMatchObject({
      "/api/assets/[...slug]": ["./assets/private/**/*"],
    });

    const adminRule = headerRules.find((r) => r.source === "/admin/:path*");
    const apiRule = headerRules.find((r) => r.source === "/api/:path*");
    expect(adminRule?.headers).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" }),
      ])
    );
    expect(apiRule?.headers).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" }),
      ])
    );

    // Root layout no longer forces `/` canonical onto subpages
    expect(rootMeta.alternates?.canonical).toBeUndefined();
    expect(String(aboutMeta.alternates?.canonical)).toMatch(/\/about$/);
    expect(String(contactMeta.alternates?.canonical)).toMatch(/\/contact$/);
    expect(String(productsMeta.alternates?.canonical)).toMatch(/\/products$/);
    expect(adminLoginMeta.robots).toEqual({ index: false, follow: false });
    expect(adminDashboardMeta.robots).toEqual({ index: false, follow: false });

    const robotsText = await getRobots().text();
    expect(robotsText).toContain("Disallow: /admin");
    expect(robotsText).toContain("Disallow: /api/");
    expect(robotsText).not.toContain("Disallow: /products");

    const sitemapXml = await getSitemap().text();
    expect(sitemapXml).toContain("/dea</loc>");
    expect(sitemapXml).toContain("/brands</loc>");
    expect(sitemapXml).not.toContain("/admin");
    expect(sitemapXml).not.toContain("/api/");
  });
});
