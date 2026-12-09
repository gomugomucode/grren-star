/**
 * @jest-environment node
 */
const mockLeadFindMany = jest.fn();
const mockLeadCount = jest.fn();
const mockRfqFindMany = jest.fn();
const mockRfqCount = jest.fn();

jest.mock("../../lib/prisma", () => ({
  __esModule: true,
  isDatabaseConfigured: () => Boolean(process.env.DATABASE_URL?.trim()),
  getPrismaClient: () =>
    process.env.DATABASE_URL?.trim()
      ? {
          lead: {
            findMany: (...args: unknown[]) => mockLeadFindMany(...args),
            count: (...args: unknown[]) => mockLeadCount(...args),
          },
          rfqRequest: {
            findMany: (...args: unknown[]) => mockRfqFindMany(...args),
            count: (...args: unknown[]) => mockRfqCount(...args),
          },
          revokedAdminSession: {
            findUnique: jest.fn().mockResolvedValue(null),
          },
        }
      : null,
}));

import { GET as getRobots } from "@/app/robots.txt/route";
import { GET as getSitemap } from "@/app/sitemap.xml/route";
import { GET as getAdminLeads } from "@/app/api/admin/leads/route";
import { GET as getAdminRfqs } from "@/app/api/admin/rfq/route";
import {
  ADMIN_SESSION_COOKIE,
  createAdminSessionToken,
  createScryptPasswordHash,
  resetInMemoryRevokedSessions,
} from "@/lib/admin-auth";
import {
  AdminLeadUpdateSchema,
  AdminRfqUpdateSchema,
  isValidRecordId,
  parseAdminListParams,
} from "@/lib/admin-validation";

describe("Phase 5 production readiness: SEO, admin validation, and DB failure resilience", () => {
  const originalEnv = { ...process.env };
  let errSpy: jest.SpyInstance;

  beforeEach(() => {
    resetInMemoryRevokedSessions();
    mockLeadFindMany.mockReset();
    mockLeadCount.mockReset();
    mockRfqFindMany.mockReset();
    mockRfqCount.mockReset();
    process.env = {
      ...originalEnv,
      ADMIN_SESSION_SECRET: "9vK$2mQ8xR4pZ7wN1cB6tH3jL5yD8fG0",
      ADMIN_PASSWORD_HASH: createScryptPasswordHash("prod-readiness-pass"),
      DATABASE_URL: "postgres://db/test",
    };
    errSpy = jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    errSpy.mockRestore();
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it("validates admin query params, IDs, and lead/RFQ update payloads strictly", () => {
    expect(isValidRecordId("lead-123_abc")).toBe(true);
    expect(isValidRecordId("../etc/passwd")).toBe(false);
    expect(isValidRecordId("ab")).toBe(false);

    const validList = parseAdminListParams(
      new URLSearchParams({ q: "  Butwal  gate ", status: "NEW", page: "2", pageSize: "20" })
    );
    expect(validList.success).toBe(true);
    if (validList.success) {
      expect(validList.data).toMatchObject({
        q: "Butwal gate",
        status: "NEW",
        page: 2,
        pageSize: 20,
      });
    }

    const badPage = parseAdminListParams(new URLSearchParams({ page: "-5" }));
    expect(badPage.success).toBe(false);

    expect(AdminLeadUpdateSchema.safeParse({}).success).toBe(false);
    expect(
      AdminLeadUpdateSchema.safeParse({
        status: "QUALIFIED",
        followUpAt: "invalid-date",
      }).success
    ).toBe(false);
    expect(
      AdminRfqUpdateSchema.safeParse({
        status: "QUOTED",
        assignedTo: "  Kiran  ",
        followUpAt: "2026-12-20",
        internalNotes: "  Quoted NPR 95,000  ",
      }).success
    ).toBe(true);
  });

  it("serves compliant robots.txt and sitemap.xml excluding internal admin/API paths", async () => {
    const robotsRes = getRobots();
    expect(robotsRes.status).toBe(200);
    const robotsText = await robotsRes.text();
    expect(robotsText).toContain("Disallow: /admin");
    expect(robotsText).toContain("Disallow: /api/");
    expect(robotsText).toContain("Sitemap:");

    const sitemapRes = getSitemap();
    expect(sitemapRes.status).toBe(200);
    const sitemapXml = await sitemapRes.text();
    expect(sitemapXml).toContain("/dea</loc>");
    expect(sitemapXml).toContain("/brands</loc>");
    expect(sitemapXml).toContain("/products/automatic-sliding-gate</loc>");
    expect(sitemapXml).not.toContain("/admin");
    expect(sitemapXml).not.toContain("/api/");
  });

  it("returns safe 503 responses without internal DB details when admin queries fail", async () => {
    const token = createAdminSessionToken();
    mockLeadFindMany.mockRejectedValue(
      new Error("FATAL: password authentication failed for postgresql://secret")
    );
    mockRfqFindMany.mockRejectedValue(new Error("ECONNRESET db.internal:5432"));

    const leadsErrRes = await getAdminLeads(
      new Request("http://localhost:3000/api/admin/leads", {
        headers: { cookie: `${ADMIN_SESSION_COOKIE}=${token}` },
      })
    );
    expect(leadsErrRes.status).toBe(503);
    const leadsBody = await leadsErrRes.json();
    expect(leadsBody.success).toBe(false);
    expect(JSON.stringify(leadsBody)).not.toContain("postgresql://");

    const rfqsErrRes = await getAdminRfqs(
      new Request("http://localhost:3000/api/admin/rfq", {
        headers: { cookie: `${ADMIN_SESSION_COOKIE}=${token}` },
      })
    );
    expect(rfqsErrRes.status).toBe(503);
    const rfqsBody = await rfqsErrRes.json();
    expect(rfqsBody.success).toBe(false);
    expect(JSON.stringify(rfqsBody)).not.toContain("ECONNRESET");
  });
});
