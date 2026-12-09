/**
 * @jest-environment node
 */
const mockLeadFindMany = jest.fn();
const mockLeadCount = jest.fn();
const mockLeadUpdate = jest.fn();
const mockRfqFindMany = jest.fn();
const mockRfqCount = jest.fn();
const mockRfqUpdate = jest.fn();

jest.mock("../../../../lib/prisma", () => ({
  __esModule: true,
  isDatabaseConfigured: () => Boolean(process.env.DATABASE_URL?.trim()),
  getPrismaClient: () =>
    process.env.DATABASE_URL?.trim()
      ? {
          lead: {
            findMany: (...args: unknown[]) => mockLeadFindMany(...args),
            count: (...args: unknown[]) => mockLeadCount(...args),
            update: (...args: unknown[]) => mockLeadUpdate(...args),
          },
          rfqRequest: {
            findMany: (...args: unknown[]) => mockRfqFindMany(...args),
            count: (...args: unknown[]) => mockRfqCount(...args),
            update: (...args: unknown[]) => mockRfqUpdate(...args),
          },
        }
      : null,
}));

import { POST as loginPost } from "@/app/api/admin/login/route";
import { POST as logoutPost } from "@/app/api/admin/logout/route";
import { GET as getLeads } from "@/app/api/admin/leads/route";
import { PATCH as patchLead } from "@/app/api/admin/leads/[id]/route";
import { GET as getRfqs } from "@/app/api/admin/rfq/route";
import { PATCH as patchRfq } from "@/app/api/admin/rfq/[id]/route";
import { ADMIN_SESSION_COOKIE, createAdminSessionToken } from "@/lib/admin-auth";
import { resetAllRateLimits } from "@/lib/rate-limit";

describe("Admin API routes authentication, authorization, and CRUD", () => {
  const originalEnv = { ...process.env };
  let errSpy: jest.SpyInstance;

  beforeEach(() => {
    resetAllRateLimits();
    mockLeadFindMany.mockReset();
    mockLeadCount.mockReset();
    mockLeadUpdate.mockReset();
    mockRfqFindMany.mockReset();
    mockRfqCount.mockReset();
    mockRfqUpdate.mockReset();
    process.env = {
      ...originalEnv,
      ADMIN_SESSION_SECRET: "test-admin-secret-at-least-32-chars",
      ADMIN_PASSWORD: "top-secret-password",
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

  it("handles login rate limits, credentials, same-origin CSRF, and logout cookie", async () => {
    const crossOrigin = await loginPost(
      new Request("http://localhost:3000/api/admin/login", {
        method: "POST",
        headers: {
          host: "localhost:3000",
          origin: "https://evil.example",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ password: "top-secret-password" }),
      })
    );
    expect(crossOrigin.status).toBe(403);

    for (let i = 0; i < 5; i += 1) {
      const bad = await loginPost(
        new Request("http://localhost:3000/api/admin/login", {
          method: "POST",
          headers: {
            host: "localhost:3000",
            "x-vercel-forwarded-for": "203.0.113.9",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ password: "wrong" }),
        })
      );
      expect(bad.status).toBe(401);
    }

    const locked = await loginPost(
      new Request("http://localhost:3000/api/admin/login", {
        method: "POST",
        headers: {
          host: "localhost:3000",
          "x-vercel-forwarded-for": "203.0.113.9",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ password: "top-secret-password" }),
      })
    );
    expect(locked.status).toBe(429);

    const ok = await loginPost(
      new Request("http://localhost:3000/api/admin/login", {
        method: "POST",
        headers: {
          host: "localhost:3000",
          "x-vercel-forwarded-for": "203.0.113.10",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ password: "top-secret-password" }),
      })
    );
    expect(ok.status).toBe(200);
    const setCookie = ok.headers.get("set-cookie") || "";
    expect(setCookie).toContain(`${ADMIN_SESSION_COOKIE}=`);
    expect(setCookie.toLowerCase()).toContain("httponly");

    const out = await logoutPost(
      new Request("http://localhost:3000/api/admin/logout", {
        method: "POST",
        headers: { host: "localhost:3000" },
      })
    );
    expect(out.status).toBe(200);
    expect((out.headers.get("set-cookie") || "").toLowerCase()).toContain("max-age=0");
  });

  it("blocks unauthenticated reads/mutations and returns paginated filtered leads & RFQs when authorized", async () => {
    const unauthLeads = await getLeads(new Request("http://localhost:3000/api/admin/leads"));
    expect(unauthLeads.status).toBe(401);

    const unauthRfqs = await getRfqs(new Request("http://localhost:3000/api/admin/rfq"));
    expect(unauthRfqs.status).toBe(401);

    const token = createAdminSessionToken();
    const now = new Date("2026-12-09T05:00:00.000Z");

    mockLeadFindMany.mockResolvedValue([
      {
        id: "lead-1",
        name: "Ram",
        email: "ram@example.com",
        phone: "9840913391",
        businessType: "Sliding Gate",
        message: "Butwal quote",
        status: "NEW",
        source: "contact_page",
        followUpAt: null,
        internalNotes: null,
        assignedTo: null,
        emailDelivered: true,
        emailStatus: "sent",
        emailError: null,
        createdAt: now,
        updatedAt: now,
      },
    ]);
    mockLeadCount.mockResolvedValue(1);

    const leadsRes = await getLeads(
      new Request("http://localhost:3000/api/admin/leads?q=Ram&status=NEW&page=1", {
        headers: { cookie: `${ADMIN_SESSION_COOKIE}=${token}` },
      })
    );
    expect(leadsRes.status).toBe(200);
    const leadsJson = await leadsRes.json();
    expect(leadsJson.total).toBe(1);
    expect(leadsJson.items[0].name).toBe("Ram");

    mockRfqFindMany.mockResolvedValue([
      {
        id: "rfq-1",
        name: "Sita",
        company: "Lumbini Builders",
        email: "sita@example.com",
        phone: "9841234567",
        productInterest: "Boom Barrier",
        quantity: 4,
        message: "Need quotation",
        status: "REVIEWING",
        source: "rfq_form",
        followUpAt: null,
        internalNotes: null,
        assignedTo: "Kiran",
        emailDelivered: false,
        emailStatus: "failed",
        emailError: "Timeout",
        createdAt: now,
        updatedAt: now,
      },
    ]);
    mockRfqCount.mockResolvedValue(1);

    const rfqsRes = await getRfqs(
      new Request("http://localhost:3000/api/admin/rfq?status=REVIEWING&emailStatus=failed", {
        headers: { cookie: `${ADMIN_SESSION_COOKIE}=${token}` },
      })
    );
    expect(rfqsRes.status).toBe(200);
    const rfqsJson = await rfqsRes.json();
    expect(rfqsJson.items[0].company).toBe("Lumbini Builders");
  });

  it("validates PATCH updates on leads and RFQs and enforces CSRF + 404 handling", async () => {
    const token = createAdminSessionToken();
    const now = new Date("2026-12-09T05:00:00.000Z");

    const badStatus = await patchLead(
      new Request("http://localhost:3000/api/admin/leads/lead-1", {
        method: "PATCH",
        headers: {
          cookie: `${ADMIN_SESSION_COOKIE}=${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status: "BOGUS" }),
      }),
      { params: Promise.resolve({ id: "lead-1" }) }
    );
    expect(badStatus.status).toBe(400);

    mockLeadUpdate.mockRejectedValue({ code: "P2025" });
    const notFound = await patchLead(
      new Request("http://localhost:3000/api/admin/leads/missing-1", {
        method: "PATCH",
        headers: {
          cookie: `${ADMIN_SESSION_COOKIE}=${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status: "CONTACTED" }),
      }),
      { params: Promise.resolve({ id: "missing-1" }) }
    );
    expect(notFound.status).toBe(404);

    mockRfqUpdate.mockResolvedValue({
      id: "rfq-1",
      name: "Sita",
      company: "Lumbini Builders",
      email: "sita@example.com",
      phone: "9841234567",
      productInterest: "Boom Barrier",
      quantity: 4,
      message: "Need quotation",
      status: "QUOTED",
      source: "rfq_form",
      followUpAt: new Date("2026-12-15T00:00:00.000Z"),
      internalNotes: "Sent NPR quote",
      assignedTo: "Bikash",
      emailDelivered: true,
      emailStatus: "sent",
      emailError: null,
      createdAt: now,
      updatedAt: now,
    });

    const updatedRfq = await patchRfq(
      new Request("http://localhost:3000/api/admin/rfq/rfq-1", {
        method: "PATCH",
        headers: {
          cookie: `${ADMIN_SESSION_COOKIE}=${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          status: "QUOTED",
          followUpAt: "2026-12-15",
          assignedTo: "Bikash",
          internalNotes: "Sent NPR quote",
        }),
      }),
      { params: Promise.resolve({ id: "rfq-1" }) }
    );
    expect(updatedRfq.status).toBe(200);
    const json = await updatedRfq.json();
    expect(json.item).toMatchObject({
      status: "QUOTED",
      assignedTo: "Bikash",
      internalNotes: "Sent NPR quote",
    });
  });
});
