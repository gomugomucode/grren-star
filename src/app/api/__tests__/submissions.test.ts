/**
 * @jest-environment node
 */
const mockLeadCreate = jest.fn();
const mockLeadUpdate = jest.fn();
const mockRfqCreate = jest.fn();
const mockRfqUpdate = jest.fn();
const mockActivityCreate = jest.fn();
const mockSendLeadNotification = jest.fn();
const mockSendRfqNotification = jest.fn();

const mockTxClient = {
  lead: {
    create: (...args: unknown[]) => mockLeadCreate(...args),
    update: (...args: unknown[]) => mockLeadUpdate(...args),
  },
  rfqRequest: {
    create: (...args: unknown[]) => mockRfqCreate(...args),
    update: (...args: unknown[]) => mockRfqUpdate(...args),
  },
  enquiryActivity: {
    create: (...args: unknown[]) => mockActivityCreate(...args),
  },
};

jest.mock("../../../lib/prisma", () => ({
  __esModule: true,
  isDatabaseConfigured: () => Boolean(process.env.DATABASE_URL?.trim()),
  getPrismaClient: () =>
    process.env.DATABASE_URL?.trim()
      ? {
          ...mockTxClient,
          $transaction: async <T>(fn: (tx: typeof mockTxClient) => Promise<T>) =>
            fn(mockTxClient),
        }
      : null,
}));

jest.mock("../../../lib/mail", () => {
  const actual = jest.requireActual("../../../lib/mail");
  return {
    __esModule: true,
    ...actual,
    isSmtpConfigured: () => Boolean(process.env.SMTP_HOST?.trim()),
    sendLeadNotification: (...args: unknown[]) => mockSendLeadNotification(...args),
    sendRfqNotification: (...args: unknown[]) => mockSendRfqNotification(...args),
  };
});

import { POST as postLead } from "@/app/api/leads/route";
import { POST as postRfq } from "@/app/api/rfq/route";
import { resetAllRateLimits } from "@/lib/rate-limit";

function makeRequest(url: string, body: unknown, ip = "203.0.113.50"): Request {
  return new Request(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-vercel-forwarded-for": ip,
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

const validLeadPayload = {
  name: "Hari Sharma",
  email: "hari@example.com",
  phone: "+977 9840913391",
  businessType: "Automatic Sliding Gate",
  message: "Need gate motor pricing in Butwal",
};

const validRfqPayload = {
  name: "Sita Gurung",
  company: "Pokhara Plaza",
  email: "sita@example.com",
  phone: "9841234567",
  productInterest: "Automatic Boom Barriers",
  quantity: 2,
  message: "4m boom barrier quote",
};

describe("POST /api/leads and POST /api/rfq reliability", () => {
  const originalEnv = { ...process.env };
  let errSpy: jest.SpyInstance;
  let warnSpy: jest.SpyInstance;

  beforeEach(() => {
    resetAllRateLimits();
    mockLeadCreate.mockReset();
    mockLeadUpdate.mockReset();
    mockRfqCreate.mockReset();
    mockRfqUpdate.mockReset();
    mockActivityCreate.mockReset();
    mockActivityCreate.mockResolvedValue({ id: "act-1" });
    mockSendLeadNotification.mockReset();
    mockSendRfqNotification.mockReset();
    process.env = { ...originalEnv };
    delete process.env.DATABASE_URL;
    delete process.env.SMTP_HOST;
    errSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    errSpy.mockRestore();
    warnSpy.mockRestore();
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it("returns 400 on malformed JSON and honeypot submissions", async () => {
    const badJsonRes = await postLead(makeRequest("http://localhost/api/leads", "{bad"));
    expect(badJsonRes.status).toBe(400);

    process.env.DATABASE_URL = "postgres://db/test";
    const botRes = await postLead(
      makeRequest("http://localhost/api/leads", {
        ...validLeadPayload,
        website: "https://spam.invalid",
      })
    );
    expect(botRes.status).toBe(400);
    expect(mockLeadCreate).not.toHaveBeenCalled();
  });

  it("returns 503 when neither DATABASE_URL nor SMTP is configured", async () => {
    const res = await postLead(
      makeRequest("http://localhost/api/leads", validLeadPayload)
    );
    expect(res.status).toBe(503);
    const json = await res.json();
    expect(json).toMatchObject({
      success: false,
      databaseStatus: "unconfigured",
      emailStatus: "unconfigured",
    });
  });

  it("returns 201 when DB and email both succeed", async () => {
    process.env.DATABASE_URL = "postgres://db/test";
    process.env.SMTP_HOST = "smtp.example.com";
    mockLeadCreate.mockResolvedValue({ id: "lead-real-1", ...validLeadPayload });
    mockSendLeadNotification.mockResolvedValue({ success: true, method: "smtp" });

    const res = await postLead(
      makeRequest("http://localhost/api/leads", {
        ...validLeadPayload,
        source: "contact_page",
      })
    );
    expect(res.status).toBe(201);
    const json = await res.json();
    expect(json).toMatchObject({
      success: true,
      persisted: true,
      databaseStatus: "saved",
      emailStatus: "sent",
      lead: { id: "lead-real-1" },
    });
    expect(mockLeadCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({ source: "contact_page" }),
      select: expect.objectContaining({
        id: true,
        status: true,
      }),
    });
    const selectArg = mockLeadCreate.mock.calls[0][0].select;
    expect(selectArg).not.toHaveProperty("internalNotes");
    expect(selectArg).not.toHaveProperty("assignedTo");
    expect(mockActivityCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        entityType: "LEAD",
        leadId: "lead-real-1",
        type: "CREATED",
        actor: "public_submission",
        details: { source: "contact_page" },
      }),
    });
    expect(json.lead).not.toHaveProperty("internalNotes");
    expect(mockLeadUpdate).toHaveBeenCalledWith({
      where: { id: "lead-real-1" },
      data: {
        emailDelivered: true,
        emailStatus: "sent",
        emailError: null,
      },
    });
  });

  it("returns 201 with honest emailStatus=failed when DB saves but email fails", async () => {
    process.env.DATABASE_URL = "postgres://db/test";
    process.env.SMTP_HOST = "smtp.example.com";
    mockRfqCreate.mockResolvedValue({ id: "rfq-real-1", ...validRfqPayload });
    mockSendRfqNotification.mockResolvedValue({
      success: false,
      method: "failed",
      error: "SMTP timeout",
    });

    const res = await postRfq(makeRequest("http://localhost/api/rfq", validRfqPayload));
    expect(res.status).toBe(201);
    const json = await res.json();
    expect(json).toMatchObject({
      success: true,
      persisted: true,
      databaseStatus: "saved",
      emailStatus: "failed",
      rfq: { id: "rfq-real-1" },
    });
    expect(mockActivityCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        entityType: "RFQ",
        rfqId: "rfq-real-1",
        type: "CREATED",
        actor: "public_submission",
        details: { source: "website_rfq" },
      }),
    });
    expect(json.rfq).not.toHaveProperty("internalNotes");
    expect(mockRfqUpdate).toHaveBeenCalledWith({
      where: { id: "rfq-real-1" },
      data: {
        emailDelivered: false,
        emailStatus: "failed",
        emailError: "SMTP timeout",
      },
    });
  });

  it("returns 200 without fabricating a DB record when DB fails but email succeeds", async () => {
    process.env.DATABASE_URL = "postgres://db/test";
    process.env.SMTP_HOST = "smtp.example.com";
    mockLeadCreate.mockRejectedValue(new Error("ECONNREFUSED"));
    mockSendLeadNotification.mockResolvedValue({ success: true, method: "smtp" });

    const res = await postLead(
      makeRequest("http://localhost/api/leads", validLeadPayload)
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.success).toBe(true);
    expect(json.persisted).toBe(false);
    expect(json.databaseStatus).toBe("failed");
    expect(json.emailStatus).toBe("sent");
    expect(json.lead).toBeUndefined();
  });

  it("returns 503 when both DB and email fail at runtime and releases dedupe for retry", async () => {
    process.env.DATABASE_URL = "postgres://db/test";
    process.env.SMTP_HOST = "smtp.example.com";
    mockRfqCreate.mockRejectedValue(new Error("DB down"));
    mockSendRfqNotification.mockResolvedValue({
      success: false,
      method: "failed",
      error: "SMTP down",
    });

    const failRes = await postRfq(
      makeRequest("http://localhost/api/rfq", validRfqPayload)
    );
    expect(failRes.status).toBe(503);
    const failJson = await failRes.json();
    expect(failJson).toMatchObject({
      success: false,
      databaseStatus: "failed",
      emailStatus: "failed",
    });

    mockRfqCreate.mockResolvedValue({ id: "rfq-retry-1", ...validRfqPayload });
    mockSendRfqNotification.mockResolvedValue({ success: true, method: "smtp" });
    const retryRes = await postRfq(
      makeRequest("http://localhost/api/rfq", validRfqPayload)
    );
    expect(retryRes.status).toBe(201);
  });

  it("returns 409 on duplicate submission and 429 on burst limit exceeded", async () => {
    process.env.DATABASE_URL = "postgres://db/test";
    mockLeadCreate.mockResolvedValue({ id: "lead-1", ...validLeadPayload });
    mockSendLeadNotification.mockResolvedValue({ success: false, method: "unconfigured" });

    const first = await postLead(
      makeRequest("http://localhost/api/leads", validLeadPayload)
    );
    expect(first.status).toBe(201);

    const dup = await postLead(
      makeRequest("http://localhost/api/leads", validLeadPayload)
    );
    expect(dup.status).toBe(409);

    for (let i = 0; i < 3; i += 1) {
      await postLead(
        makeRequest("http://localhost/api/leads", {
          ...validLeadPayload,
          message: `Unique requirement message ${i}`,
        })
      );
    }

    const throttled = await postLead(
      makeRequest("http://localhost/api/leads", {
        ...validLeadPayload,
        message: "Sixth attempt in same minute",
      })
    );
    expect(throttled.status).toBe(429);
    expect(throttled.headers.get("Retry-After")).toBeTruthy();
  });
});
