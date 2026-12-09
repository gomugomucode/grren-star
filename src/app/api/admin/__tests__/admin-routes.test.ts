/**
 * @jest-environment node
 */
const mockRedisGet = jest.fn();
const mockRedisSet = jest.fn();
const mockRedisExec = jest.fn();

jest.mock("@upstash/redis", () => ({
  __esModule: true,
  Redis: jest.fn().mockImplementation(() => ({
    get: (...args: unknown[]) => mockRedisGet(...args),
    set: (...args: unknown[]) => mockRedisSet(...args),
    pipeline: () => ({
      incr: jest.fn(),
      expire: jest.fn(),
      exec: (...args: unknown[]) => mockRedisExec(...args),
    }),
  })),
}));

const mockLeadFindMany = jest.fn();
const mockLeadCount = jest.fn();
const mockLeadFindUnique = jest.fn();
const mockLeadFindUniqueOrThrow = jest.fn();
const mockLeadUpdate = jest.fn();
const mockRfqFindMany = jest.fn();
const mockRfqCount = jest.fn();
const mockRfqFindUnique = jest.fn();
const mockRfqFindUniqueOrThrow = jest.fn();
const mockRfqUpdate = jest.fn();
const mockActivityCreateMany = jest.fn();

const revokedDbSessions = new Set<string>();
const mockRevokedUpsert = jest.fn(
  async ({ create }: { create: { jti: string } }) => {
    revokedDbSessions.add(create.jti);
    return create;
  }
);
const mockRevokedFindUnique = jest.fn(
  async ({ where }: { where: { jti: string } }) =>
    revokedDbSessions.has(where.jti) ? { jti: where.jti } : null
);

const mockTxClient = {
  lead: {
    findUnique: (...args: unknown[]) => mockLeadFindUnique(...args),
    findUniqueOrThrow: (...args: unknown[]) => mockLeadFindUniqueOrThrow(...args),
    update: (...args: unknown[]) => mockLeadUpdate(...args),
  },
  rfqRequest: {
    findUnique: (...args: unknown[]) => mockRfqFindUnique(...args),
    findUniqueOrThrow: (...args: unknown[]) => mockRfqFindUniqueOrThrow(...args),
    update: (...args: unknown[]) => mockRfqUpdate(...args),
  },
  enquiryActivity: {
    createMany: (...args: unknown[]) => mockActivityCreateMany(...args),
  },
};

jest.mock("../../../../lib/prisma", () => ({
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
            upsert: (...args: unknown[]) => mockRevokedUpsert(...(args as [{ create: { jti: string } }])),
            findUnique: (...args: unknown[]) =>
              mockRevokedFindUnique(...(args as [{ where: { jti: string } }])),
          },
          $transaction: async <T>(fn: (tx: typeof mockTxClient) => Promise<T>) =>
            fn(mockTxClient),
        }
      : null,
}));

import { POST as loginPost } from "@/app/api/admin/login/route";
import { POST as logoutPost } from "@/app/api/admin/logout/route";
import { GET as getLeads } from "@/app/api/admin/leads/route";
import { PATCH as patchLead } from "@/app/api/admin/leads/[id]/route";
import { GET as getRfqs } from "@/app/api/admin/rfq/route";
import { PATCH as patchRfq } from "@/app/api/admin/rfq/[id]/route";
import {
  ADMIN_SESSION_COOKIE,
  createAdminSessionToken,
  createScryptPasswordHash,
  resetInMemoryRevokedSessions,
} from "@/lib/admin-auth";
import { resetAllRateLimits } from "@/lib/rate-limit";

function extractSetCookieToken(setCookie: string): string | null {
  const match = setCookie.match(new RegExp(`${ADMIN_SESSION_COOKIE}=([^;]+)`));
  return match ? decodeURIComponent(match[1]) : null;
}

describe("Admin API routes authentication, revocation, authorization, and atomic activity logs", () => {
  const originalEnv = { ...process.env };
  let errSpy: jest.SpyInstance;

  beforeEach(() => {
    resetAllRateLimits();
    resetInMemoryRevokedSessions();
    revokedDbSessions.clear();
    mockLeadFindMany.mockReset();
    mockLeadCount.mockReset();
    mockLeadFindUnique.mockReset();
    mockLeadFindUniqueOrThrow.mockReset();
    mockLeadUpdate.mockReset();
    mockRfqFindMany.mockReset();
    mockRfqCount.mockReset();
    mockRfqFindUnique.mockReset();
    mockRfqFindUniqueOrThrow.mockReset();
    mockRfqUpdate.mockReset();
    mockActivityCreateMany.mockReset();
    mockActivityCreateMany.mockResolvedValue({ count: 1 });
    mockRevokedUpsert.mockClear();
    mockRevokedFindUnique.mockClear();
    process.env = {
      ...originalEnv,
      ADMIN_SESSION_SECRET: "9vK$2mQ8xR4pZ7wN1cB6tH3jL5yD8fG0",
      ADMIN_PASSWORD_HASH: createScryptPasswordHash("top-secret-password"),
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

  it("handles login rate limits, credentials, CSRF, and rejects copied tokens after server-side logout revocation", async () => {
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

    const issuedToken = extractSetCookieToken(setCookie);
    expect(issuedToken).toBeTruthy();

    // Logout with the issued session cookie must revoke it server-side
    const out = await logoutPost(
      new Request("http://localhost:3000/api/admin/logout", {
        method: "POST",
        headers: {
          host: "localhost:3000",
          cookie: `${ADMIN_SESSION_COOKIE}=${issuedToken}`,
        },
      })
    );
    expect(out.status).toBe(200);
    expect((out.headers.get("set-cookie") || "").toLowerCase()).toContain("max-age=0");
    expect(mockRevokedUpsert).toHaveBeenCalledTimes(1);

    // Replaying the previously copied session cookie after logout must fail with 401
    const replayAfterLogout = await getLeads(
      new Request("http://localhost:3000/api/admin/leads", {
        headers: { cookie: `${ADMIN_SESSION_COOKIE}=${issuedToken}` },
      })
    );
    expect(replayAfterLogout.status).toBe(401);

    // Simulate another serverless instance (cleared in-memory map) still seeing DB revocation
    resetInMemoryRevokedSessions();
    const crossInstanceReplay = await getRfqs(
      new Request("http://localhost:3000/api/admin/rfq", {
        headers: { cookie: `${ADMIN_SESSION_COOKIE}=${issuedToken}` },
      })
    );
    expect(crossInstanceReplay.status).toBe(401);
    expect(mockRevokedFindUnique).toHaveBeenCalled();
  });

  it("blocks unauthorized access across every protected admin operation", async () => {
    expect((await getLeads(new Request("http://localhost:3000/api/admin/leads"))).status).toBe(401);
    expect((await getRfqs(new Request("http://localhost:3000/api/admin/rfq"))).status).toBe(401);

    const unauthPatchLead = await patchLead(
      new Request("http://localhost:3000/api/admin/leads/lead-1", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "CONTACTED" }),
      }),
      { params: Promise.resolve({ id: "lead-1" }) }
    );
    expect(unauthPatchLead.status).toBe(401);

    const unauthPatchRfq = await patchRfq(
      new Request("http://localhost:3000/api/admin/rfq/rfq-1", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "QUOTED" }),
      }),
      { params: Promise.resolve({ id: "rfq-1" }) }
    );
    expect(unauthPatchRfq.status).toBe(401);

    // Missing server auth secret must fail closed (503), never leak data
    delete process.env.ADMIN_SESSION_SECRET;
    const unconfiguredGet = await getLeads(new Request("http://localhost:3000/api/admin/leads"));
    expect(unconfiguredGet.status).toBe(503);
  });

  it("returns paginated filtered leads & RFQs when authorized and sets Cache-Control: no-store", async () => {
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
        activities: [
          {
            id: "act-1",
            entityType: "LEAD",
            leadId: "lead-1",
            rfqId: null,
            type: "CREATED",
            actor: "public_submission",
            details: { source: "contact_page" },
            createdAt: now,
          },
        ],
      },
    ]);
    mockLeadCount.mockResolvedValue(1);

    const leadsRes = await getLeads(
      new Request("http://localhost:3000/api/admin/leads?q=Ram&status=NEW&page=1", {
        headers: { cookie: `${ADMIN_SESSION_COOKIE}=${token}` },
      })
    );
    expect(leadsRes.status).toBe(200);
    expect(leadsRes.headers.get("cache-control")).toContain("no-store");
    const leadsJson = await leadsRes.json();
    expect(leadsJson.total).toBe(1);
    expect(leadsJson.items[0].activities).toHaveLength(1);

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
        activities: [],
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

  it("writes activity records atomically on status, note, follow-up, and assignment updates and enforces transaction consistency", async () => {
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

    mockLeadFindUnique.mockResolvedValue(null);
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

    // Lead status + note update logs both STATUS_CHANGED (with previous/new) and NOTE_ADDED
    mockLeadFindUnique.mockResolvedValue({
      status: "NEW",
      followUpAt: null,
      internalNotes: null,
      assignedTo: null,
    });
    mockLeadUpdate.mockResolvedValue({ id: "lead-1" });
    mockLeadFindUniqueOrThrow.mockResolvedValue({
      id: "lead-1",
      name: "Ram",
      email: "ram@example.com",
      phone: "9840913391",
      businessType: "Sliding Gate",
      message: "Butwal quote",
      status: "QUALIFIED",
      source: "contact_page",
      followUpAt: null,
      internalNotes: "Called customer; site visit scheduled",
      assignedTo: null,
      emailDelivered: true,
      emailStatus: "sent",
      emailError: null,
      createdAt: now,
      updatedAt: now,
      activities: [
        {
          id: "act-status",
          entityType: "LEAD",
          leadId: "lead-1",
          rfqId: null,
          type: "STATUS_CHANGED",
          actor: "admin",
          details: { previousStatus: "NEW", newStatus: "QUALIFIED" },
          createdAt: now,
        },
        {
          id: "act-note",
          entityType: "LEAD",
          leadId: "lead-1",
          rfqId: null,
          type: "NOTE_ADDED",
          actor: "admin",
          details: { action: "added", note: "Called customer; site visit scheduled" },
          createdAt: now,
        },
      ],
    });

    const updatedLead = await patchLead(
      new Request("http://localhost:3000/api/admin/leads/lead-1", {
        method: "PATCH",
        headers: {
          cookie: `${ADMIN_SESSION_COOKIE}=${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          status: "QUALIFIED",
          internalNotes: "Called customer; site visit scheduled",
        }),
      }),
      { params: Promise.resolve({ id: "lead-1" }) }
    );
    expect(updatedLead.status).toBe(200);
    expect(mockActivityCreateMany).toHaveBeenCalledWith({
      data: expect.arrayContaining([
        expect.objectContaining({
          entityType: "LEAD",
          leadId: "lead-1",
          type: "STATUS_CHANGED",
          actor: "admin",
          details: expect.objectContaining({
            previousStatus: "NEW",
            newStatus: "QUALIFIED",
          }),
        }),
        expect.objectContaining({
          entityType: "LEAD",
          leadId: "lead-1",
          type: "NOTE_ADDED",
          actor: "admin",
          details: expect.objectContaining({
            action: "added",
            note: "Called customer; site visit scheduled",
          }),
        }),
      ]),
    });

    // Failure to create activity rejects the transaction rather than silently returning 200
    mockLeadFindUniqueOrThrow.mockClear();
    mockActivityCreateMany.mockRejectedValueOnce(new Error("Audit write failed"));
    const txFailure = await patchLead(
      new Request("http://localhost:3000/api/admin/leads/lead-1", {
        method: "PATCH",
        headers: {
          cookie: `${ADMIN_SESSION_COOKIE}=${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status: "CONVERTED" }),
      }),
      { params: Promise.resolve({ id: "lead-1" }) }
    );
    expect(txFailure.status).toBe(503);
    expect(mockLeadFindUniqueOrThrow).not.toHaveBeenCalled();

    // RFQ multi-field update tracks status, follow-up, assignment, and notes
    mockRfqFindUnique.mockResolvedValue({
      status: "REVIEWING",
      followUpAt: null,
      internalNotes: null,
      assignedTo: "Kiran",
    });
    mockRfqUpdate.mockResolvedValue({ id: "rfq-1" });
    mockRfqFindUniqueOrThrow.mockResolvedValue({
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
      activities: [],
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
    expect(mockActivityCreateMany).toHaveBeenLastCalledWith({
      data: expect.arrayContaining([
        expect.objectContaining({
          entityType: "RFQ",
          rfqId: "rfq-1",
          type: "STATUS_CHANGED",
          details: expect.objectContaining({ previousStatus: "REVIEWING", newStatus: "QUOTED" }),
        }),
        expect.objectContaining({
          entityType: "RFQ",
          rfqId: "rfq-1",
          type: "FOLLOW_UP_CHANGED",
          details: expect.objectContaining({
            previousFollowUpAt: null,
            newFollowUpAt: "2026-12-15T00:00:00.000Z",
          }),
        }),
        expect.objectContaining({
          entityType: "RFQ",
          rfqId: "rfq-1",
          type: "ASSIGNMENT_CHANGED",
          details: expect.objectContaining({ previousAssignedTo: "Kiran", newAssignedTo: "Bikash" }),
        }),
        expect.objectContaining({
          entityType: "RFQ",
          rfqId: "rfq-1",
          type: "NOTE_ADDED",
          details: expect.objectContaining({ action: "added", note: "Sent NPR quote" }),
        }),
      ]),
    });
  });

  it("rejects expired sessions, enforces CSRF on logout and PATCH routes, and degrades safely when Redis fails", async () => {
    // 1. Expired session rejected with 401
    const expiredToken = createAdminSessionToken(1_000); // expired long ago
    const expiredLeadsRes = await getLeads(
      new Request("http://localhost:3000/api/admin/leads", {
        headers: { cookie: `${ADMIN_SESSION_COOKIE}=${expiredToken}` },
      })
    );
    expect(expiredLeadsRes.status).toBe(401);

    const expiredPatchRes = await patchLead(
      new Request("http://localhost:3000/api/admin/leads/lead-1", {
        method: "PATCH",
        headers: {
          cookie: `${ADMIN_SESSION_COOKIE}=${expiredToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status: "CONTACTED" }),
      }),
      { params: Promise.resolve({ id: "lead-1" }) }
    );
    expect(expiredPatchRes.status).toBe(401);

    // 2. CSRF protection across logout, PATCH lead, and PATCH rfq
    const liveToken = createAdminSessionToken();
    const csrfLogoutOrigin = await logoutPost(
      new Request("http://localhost:3000/api/admin/logout", {
        method: "POST",
        headers: {
          host: "localhost:3000",
          origin: "https://attacker.example",
          cookie: `${ADMIN_SESSION_COOKIE}=${liveToken}`,
        },
      })
    );
    expect(csrfLogoutOrigin.status).toBe(403);

    const csrfLogoutSecFetch = await logoutPost(
      new Request("http://localhost:3000/api/admin/logout", {
        method: "POST",
        headers: {
          host: "localhost:3000",
          "sec-fetch-site": "cross-site",
          cookie: `${ADMIN_SESSION_COOKIE}=${liveToken}`,
        },
      })
    );
    expect(csrfLogoutSecFetch.status).toBe(403);

    const csrfPatchLead = await patchLead(
      new Request("http://localhost:3000/api/admin/leads/lead-1", {
        method: "PATCH",
        headers: {
          host: "localhost:3000",
          origin: "https://attacker.example",
          cookie: `${ADMIN_SESSION_COOKIE}=${liveToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status: "CONTACTED" }),
      }),
      { params: Promise.resolve({ id: "lead-1" }) }
    );
    expect(csrfPatchLead.status).toBe(403);

    const csrfPatchRfq = await patchRfq(
      new Request("http://localhost:3000/api/admin/rfq/rfq-1", {
        method: "PATCH",
        headers: {
          host: "localhost:3000",
          "sec-fetch-site": "cross-site",
          cookie: `${ADMIN_SESSION_COOKIE}=${liveToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status: "QUOTED" }),
      }),
      { params: Promise.resolve({ id: "rfq-1" }) }
    );
    expect(csrfPatchRfq.status).toBe(403);

    const nonJsonPatchLead = await patchLead(
      new Request("http://localhost:3000/api/admin/leads/lead-1", {
        method: "PATCH",
        headers: {
          host: "localhost:3000",
          cookie: `${ADMIN_SESSION_COOKIE}=${liveToken}`,
          "Content-Type": "text/plain",
        },
        body: JSON.stringify({ status: "CONTACTED" }),
      }),
      { params: Promise.resolve({ id: "lead-1" }) }
    );
    expect(nonJsonPatchLead.status).toBe(400);

    // 3. Redis outage behavior: fallback for login rate limiter + fail-safe logout when Redis-only fails
    process.env.UPSTASH_REDIS_REST_URL = "https://redis.invalid";
    process.env.UPSTASH_REDIS_REST_TOKEN = "token";

    mockRedisExec.mockRejectedValue(new Error("Redis unreachable"));
    mockRedisGet.mockRejectedValue(new Error("Redis unreachable"));
    mockRedisSet.mockRejectedValue(new Error("Redis unreachable"));

    try {
      // Login rate limiter degrades cleanly to in-memory fallback when Redis throws
      const loginOk = await loginPost(
        new Request("http://localhost:3000/api/admin/login", {
          method: "POST",
          headers: {
            host: "localhost:3000",
            "x-vercel-forwarded-for": "203.0.113.88",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ password: "top-secret-password" }),
        })
      );
      expect(loginOk.status).toBe(200);

      // With both Redis and DB configured, logout succeeds via PostgreSQL RevokedAdminSession even when Redis fails
      const logoutViaDb = await logoutPost(
        new Request("http://localhost:3000/api/admin/logout", {
          method: "POST",
          headers: {
            host: "localhost:3000",
            cookie: `${ADMIN_SESSION_COOKIE}=${liveToken}`,
          },
        })
      );
      expect(logoutViaDb.status).toBe(200);

      // Replaying revoked session with Redis down still rejects via PostgreSQL RevokedAdminSession
      resetInMemoryRevokedSessions();
      const replayWhileRedisDown = await getLeads(
        new Request("http://localhost:3000/api/admin/leads", {
          headers: { cookie: `${ADMIN_SESSION_COOKIE}=${liveToken}` },
        })
      );
      expect(replayWhileRedisDown.status).toBe(401);

      // With Redis-only configured (no DB) and Redis down, logout clears browser cookie & returns 503
      delete process.env.DATABASE_URL;
      const freshToken = createAdminSessionToken();
      const logoutNoStore = await logoutPost(
        new Request("http://localhost:3000/api/admin/logout", {
          method: "POST",
          headers: {
            host: "localhost:3000",
            cookie: `${ADMIN_SESSION_COOKIE}=${freshToken}`,
          },
        })
      );
      expect(logoutNoStore.status).toBe(503);
      expect((logoutNoStore.headers.get("set-cookie") || "").toLowerCase()).toContain("max-age=0");
    } finally {
      mockRedisExec.mockReset();
      mockRedisGet.mockReset();
      mockRedisSet.mockReset();
    }
  });
});
