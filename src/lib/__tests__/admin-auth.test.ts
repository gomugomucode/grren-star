/**
 * @jest-environment node
 */
import {
  ADMIN_SESSION_COOKIE,
  createAdminSessionToken,
  createScryptPasswordHash,
  isAdminAuthConfigured,
  requireAdminRequest,
  verifyAdminPassword,
  verifyAdminSessionToken,
  verifySameOriginRequest,
} from "@/lib/admin-auth";

describe("admin authentication and session helpers", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env.ADMIN_SESSION_SECRET;
    delete process.env.ADMIN_PASSWORD;
    delete process.env.ADMIN_PASSWORD_HASH;
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it("fails closed when ADMIN_SESSION_SECRET or password is missing or too short", () => {
    expect(isAdminAuthConfigured()).toBe(false);

    process.env.ADMIN_SESSION_SECRET = "too-short";
    process.env.ADMIN_PASSWORD = "secret";
    expect(isAdminAuthConfigured()).toBe(false);

    process.env.ADMIN_SESSION_SECRET = "a-very-long-random-secret-key-1234";
    expect(isAdminAuthConfigured()).toBe(true);
  });

  it("verifies both scrypt hashes and plain ADMIN_PASSWORD cleanly", () => {
    process.env.ADMIN_PASSWORD = "CorrectHorseBatteryStaple";
    expect(verifyAdminPassword("CorrectHorseBatteryStaple")).toBe(true);
    expect(verifyAdminPassword("wrong")).toBe(false);

    process.env.ADMIN_PASSWORD_HASH = createScryptPasswordHash("StrongPass!99");
    expect(verifyAdminPassword("StrongPass!99")).toBe(true);
    expect(verifyAdminPassword("CorrectHorseBatteryStaple")).toBe(false);
  });

  it("creates, verifies, and rejects tampered or expired HMAC session tokens", () => {
    process.env.ADMIN_SESSION_SECRET = "a-very-long-random-secret-key-1234";
    process.env.ADMIN_PASSWORD = "admin-password";

    const token = createAdminSessionToken(1_000);
    expect(token).toBeTruthy();

    const verified = verifyAdminSessionToken(token, 1_500);
    expect(verified).toMatchObject({ sub: "admin", iat: 1_000 });

    const expired = verifyAdminSessionToken(token, 1_000 + 8 * 60 * 60 + 1);
    expect(expired).toBeNull();

    const tampered = `${token?.slice(0, -2)}xx`;
    expect(verifyAdminSessionToken(tampered, 1_500)).toBeNull();

    const liveToken = createAdminSessionToken();
    const reqWithCookie = new Request("http://localhost:3000/api/admin/leads", {
      headers: { cookie: `${ADMIN_SESSION_COOKIE}=${liveToken}` },
    });
    expect(requireAdminRequest(reqWithCookie).authorized).toBe(true);
  });

  it("enforces same-origin validation on Origin and Referer headers", () => {
    const sameOriginReq = new Request("https://greenstarsuppliers.com.np/api/admin/login", {
      method: "POST",
      headers: {
        host: "greenstarsuppliers.com.np",
        origin: "https://greenstarsuppliers.com.np",
      },
    });
    expect(verifySameOriginRequest(sameOriginReq)).toBe(true);

    const crossOriginReq = new Request("https://greenstarsuppliers.com.np/api/admin/login", {
      method: "POST",
      headers: {
        host: "greenstarsuppliers.com.np",
        origin: "https://attacker.example",
      },
    });
    expect(verifySameOriginRequest(crossOriginReq)).toBe(false);
  });
});
