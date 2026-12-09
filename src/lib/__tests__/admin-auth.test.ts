/**
 * @jest-environment node
 */
const mockRedisGet = jest.fn();
const mockRedisSet = jest.fn();

jest.mock("@upstash/redis", () => ({
  __esModule: true,
  Redis: jest.fn().mockImplementation(() => ({
    get: (...args: unknown[]) => mockRedisGet(...args),
    set: (...args: unknown[]) => mockRedisSet(...args),
  })),
}));

const mockRevokedUpsert = jest.fn();
const mockRevokedFindUnique = jest.fn();

jest.mock("../../lib/prisma", () => ({
  __esModule: true,
  isDatabaseConfigured: () => Boolean(process.env.DATABASE_URL?.trim()),
  getPrismaClient: () =>
    process.env.DATABASE_URL?.trim()
      ? {
          revokedAdminSession: {
            upsert: (...args: unknown[]) => mockRevokedUpsert(...args),
            findUnique: (...args: unknown[]) => mockRevokedFindUnique(...args),
          },
        }
      : null,
}));

import {
  ADMIN_SESSION_COOKIE,
  createAdminSessionToken,
  createScryptPasswordHash,
  isAdminAuthConfigured,
  isAdminSessionRevoked,
  requireAdminRequest,
  resetInMemoryRevokedSessions,
  revokeAdminSession,
  shouldUseSecureAdminCookie,
  verifyAdminPassword,
  verifyAdminSessionToken,
  verifySameOriginRequest,
} from "@/lib/admin-auth";

describe("admin authentication and session helpers", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    resetInMemoryRevokedSessions();
    mockRedisGet.mockReset();
    mockRedisSet.mockReset();
    mockRevokedUpsert.mockReset();
    mockRevokedFindUnique.mockReset();
    process.env = { ...originalEnv };
    delete process.env.ADMIN_SESSION_SECRET;
    delete process.env.ADMIN_PASSWORD;
    delete process.env.ADMIN_PASSWORD_HASH;
    delete process.env.DATABASE_URL;
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it("fails closed when ADMIN_SESSION_SECRET or password is missing, too short, or low entropy", () => {
    expect(isAdminAuthConfigured()).toBe(false);

    process.env.ADMIN_SESSION_SECRET = "too-short";
    process.env.ADMIN_PASSWORD = "secret";
    expect(isAdminAuthConfigured()).toBe(false);

    // 32 chars with repeated character still fails low-entropy guard
    process.env.ADMIN_SESSION_SECRET = "a".repeat(32);
    expect(isAdminAuthConfigured()).toBe(false);

    // 31 chars < 32 min length
    process.env.ADMIN_SESSION_SECRET = "A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p";
    expect(isAdminAuthConfigured()).toBe(false);

    process.env.ADMIN_SESSION_SECRET = "A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6";
    expect(isAdminAuthConfigured()).toBe(true);
  });

  it("enforces production secret strength and requires ADMIN_PASSWORD_HASH in production", () => {
    Object.defineProperty(process.env, "NODE_ENV", {
      value: "production",
      configurable: true,
    });

    // Rejects placeholder session secret in production
    process.env.ADMIN_SESSION_SECRET = "change-me-development-placeholder-secret-1234";
    process.env.ADMIN_PASSWORD_HASH = createScryptPasswordHash("ProdPass!2026");
    expect(isAdminAuthConfigured()).toBe(false);
    expect(createAdminSessionToken()).toBeNull();

    // Strong production session secret, but plaintext ADMIN_PASSWORD alone fails closed
    process.env.ADMIN_SESSION_SECRET = "9vK$2mQ8xR4pZ7wN1cB6tH3jL5yD8fG0";
    delete process.env.ADMIN_PASSWORD_HASH;
    process.env.ADMIN_PASSWORD = "PlaintextProdPassword123!";
    expect(isAdminAuthConfigured()).toBe(false);
    expect(verifyAdminPassword("PlaintextProdPassword123!")).toBe(false);

    // Strong secret + password hash WITHOUT a durable store fails closed in production
    process.env.ADMIN_PASSWORD_HASH = createScryptPasswordHash("ProdPass!2026");
    expect(isAdminAuthConfigured()).toBe(false);

    // Properly configured production uses ADMIN_PASSWORD_HASH + strong secret + durable store
    process.env.DATABASE_URL = "postgresql://user:pass@localhost:5432/greenstar";
    expect(isAdminAuthConfigured()).toBe(true);
    expect(verifyAdminPassword("ProdPass!2026")).toBe(true);
    expect(verifyAdminPassword("PlaintextProdPassword123!")).toBe(false);
  });

  it("prefers ADMIN_PASSWORD_HASH over plaintext ADMIN_PASSWORD cleanly", () => {
    process.env.ADMIN_PASSWORD = "CorrectHorseBatteryStaple";
    expect(verifyAdminPassword("CorrectHorseBatteryStaple")).toBe(true);
    expect(verifyAdminPassword("wrong")).toBe(false);

    process.env.ADMIN_PASSWORD_HASH = createScryptPasswordHash("StrongPass!99");
    expect(verifyAdminPassword("StrongPass!99")).toBe(true);
    expect(verifyAdminPassword("CorrectHorseBatteryStaple")).toBe(false);

    // Also supports legacy $-delimited format if pre-existing
    process.env.ADMIN_PASSWORD_HASH = process.env.ADMIN_PASSWORD_HASH.replace(/:/g, "$");
    expect(verifyAdminPassword("StrongPass!99")).toBe(true);
  });

  it("creates, verifies, revokes, and rejects tampered or expired HMAC session tokens", async () => {
    process.env.ADMIN_SESSION_SECRET = "9vK$2mQ8xR4pZ7wN1cB6tH3jL5yD8fG0";
    process.env.ADMIN_PASSWORD_HASH = createScryptPasswordHash("admin-password");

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
    const authOk = await requireAdminRequest(reqWithCookie);
    expect(authOk.authorized).toBe(true);

    if (authOk.authorized) {
      await revokeAdminSession(authOk.session);
    }
    expect(verifyAdminSessionToken(liveToken)).toBeNull();
    const afterRevoke = await requireAdminRequest(reqWithCookie);
    expect(afterRevoke.authorized).toBe(false);
  });

  it("enforces same-origin validation on Origin, Referer, and Sec-Fetch-Site", () => {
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

    const crossSiteFetch = new Request("https://greenstarsuppliers.com.np/api/admin/logout", {
      method: "POST",
      headers: {
        host: "greenstarsuppliers.com.np",
        "sec-fetch-site": "cross-site",
      },
    });
    expect(verifySameOriginRequest(crossSiteFetch)).toBe(false);
  });

  it("fails closed when Redis-only revocation backend is unavailable during verification or logout", async () => {
    const errSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    process.env.ADMIN_SESSION_SECRET = "9vK$2mQ8xR4pZ7wN1cB6tH3jL5yD8fG0";
    process.env.ADMIN_PASSWORD_HASH = createScryptPasswordHash("admin-password");
    process.env.UPSTASH_REDIS_REST_URL = "https://redis.invalid";
    process.env.UPSTASH_REDIS_REST_TOKEN = "token";

    mockRedisGet.mockRejectedValue(new Error("ECONNREFUSED redis"));
    mockRedisSet.mockRejectedValue(new Error("ECONNREFUSED redis"));

    try {
      const token = createAdminSessionToken();
      expect(token).toBeTruthy();
      const parsed = verifyAdminSessionToken(token);
      expect(parsed).toBeTruthy();

      // With Redis-only configured and failing lookup, revocation check fails closed (returns true)
      await expect(isAdminSessionRevoked(parsed!.jti)).resolves.toBe(true);
      const auth = await requireAdminRequest(
        new Request("http://localhost:3000/api/admin/leads", {
          headers: { cookie: `${ADMIN_SESSION_COOKIE}=${token}` },
        })
      );
      expect(auth.authorized).toBe(false);
      if (!auth.authorized) {
        expect(auth.response.status).toBe(401);
      }

      // With Redis-only configured and failing write, revokeAdminSession throws instead of silently succeeding
      await expect(revokeAdminSession(parsed!)).rejects.toThrow(
        "Unable to persist session revocation."
      );
    } finally {
      mockRedisGet.mockReset();
      mockRedisSet.mockReset();
      errSpy.mockRestore();
    }
  });

  it("sets Secure cookie flag in production only for HTTPS requests", () => {
    Object.defineProperty(process.env, "NODE_ENV", {
      value: "production",
      configurable: true,
    });

    expect(shouldUseSecureAdminCookie(new Request("http://localhost:3000/api/admin/login"))).toBe(
      false
    );
    expect(shouldUseSecureAdminCookie(new Request("https://greenstarsuppliers.com.np/api/admin/login"))).toBe(
      true
    );
    expect(
      shouldUseSecureAdminCookie(
        new Request("http://internal:3000/api/admin/login", {
          headers: { "x-forwarded-proto": "https" },
        })
      )
    ).toBe(true);
  });

  describe("durable revocation store guarantees (Phase 2)", () => {
    beforeEach(() => {
      process.env.ADMIN_SESSION_SECRET = "9vK$2mQ8xR4pZ7wN1cB6tH3jL5yD8fG0";
      process.env.ADMIN_PASSWORD_HASH = createScryptPasswordHash("ProdPass!2026");
    });

    it("1. fails logout when Redis succeeds but authoritative PostgreSQL fails", async () => {
      const errSpy = jest.spyOn(console, "error").mockImplementation(() => {});
      process.env.DATABASE_URL = "postgresql://user:pass@localhost:5432/greenstar";
      process.env.UPSTASH_REDIS_REST_URL = "https://redis.invalid";
      process.env.UPSTASH_REDIS_REST_TOKEN = "token";

      mockRedisSet.mockResolvedValue("OK");
      mockRevokedUpsert.mockRejectedValue(new Error("PostgreSQL write error"));

      const token = createAdminSessionToken();
      const session = verifyAdminSessionToken(token)!;

      await expect(revokeAdminSession(session)).rejects.toThrow(
        "Unable to persist session revocation."
      );
      errSpy.mockRestore();
    });

    it("2. succeeds logout when Redis fails but authoritative PostgreSQL succeeds", async () => {
      const errSpy = jest.spyOn(console, "error").mockImplementation(() => {});
      process.env.DATABASE_URL = "postgresql://user:pass@localhost:5432/greenstar";
      process.env.UPSTASH_REDIS_REST_URL = "https://redis.invalid";
      process.env.UPSTASH_REDIS_REST_TOKEN = "token";

      const dbStore = new Set<string>();
      mockRedisSet.mockRejectedValue(new Error("Redis timeout"));
      mockRedisGet.mockRejectedValue(new Error("Redis timeout"));
      mockRevokedUpsert.mockImplementation(async ({ create }: { create: { jti: string } }) => {
        dbStore.add(create.jti);
        return create;
      });
      mockRevokedFindUnique.mockImplementation(async ({ where }: { where: { jti: string } }) =>
        dbStore.has(where.jti) ? { jti: where.jti } : null
      );

      const token = createAdminSessionToken()!;
      const session = verifyAdminSessionToken(token)!;

      await expect(revokeAdminSession(session)).resolves.toBeUndefined();
      resetInMemoryRevokedSessions();

      await expect(isAdminSessionRevoked(session.jti)).resolves.toBe(true);
      errSpy.mockRestore();
    });

    it("3. fails both logout and session verification closed when both Redis and DB fail", async () => {
      const errSpy = jest.spyOn(console, "error").mockImplementation(() => {});
      process.env.DATABASE_URL = "postgresql://user:pass@localhost:5432/greenstar";
      process.env.UPSTASH_REDIS_REST_URL = "https://redis.invalid";
      process.env.UPSTASH_REDIS_REST_TOKEN = "token";

      mockRedisSet.mockRejectedValue(new Error("Redis down"));
      mockRedisGet.mockRejectedValue(new Error("Redis down"));
      mockRevokedUpsert.mockRejectedValue(new Error("DB down"));
      mockRevokedFindUnique.mockRejectedValue(new Error("DB down"));

      const token = createAdminSessionToken()!;
      const session = verifyAdminSessionToken(token)!;

      await expect(revokeAdminSession(session)).rejects.toThrow(
        "Unable to persist session revocation."
      );
      resetInMemoryRevokedSessions();
      await expect(isAdminSessionRevoked(session.jti)).resolves.toBe(true);
      errSpy.mockRestore();
    });

    it("4 & 7. rejects replayed logged-out session even after Redis restarts and evicts keys", async () => {
      process.env.DATABASE_URL = "postgresql://user:pass@localhost:5432/greenstar";
      process.env.UPSTASH_REDIS_REST_URL = "https://redis.invalid";
      process.env.UPSTASH_REDIS_REST_TOKEN = "token";

      const redisCache = new Map<string, string>();
      const dbStore = new Set<string>();
      mockRedisSet.mockImplementation(async (key: string, val: string) => {
        redisCache.set(key, val);
        return "OK";
      });
      mockRedisGet.mockImplementation(async (key: string) => redisCache.get(key) ?? null);
      mockRevokedUpsert.mockImplementation(async ({ create }: { create: { jti: string } }) => {
        dbStore.add(create.jti);
        return create;
      });
      mockRevokedFindUnique.mockImplementation(async ({ where }: { where: { jti: string } }) =>
        dbStore.has(where.jti) ? { jti: where.jti } : null
      );

      const token = createAdminSessionToken()!;
      const session = verifyAdminSessionToken(token)!;
      await revokeAdminSession(session);

      // Simulate Redis restart/eviction and fresh Node worker process
      redisCache.clear();
      resetInMemoryRevokedSessions();

      const replayReq = new Request("http://localhost:3000/api/admin/leads", {
        headers: { cookie: `${ADMIN_SESSION_COOKIE}=${token}` },
      });
      const auth = await requireAdminRequest(replayReq);
      expect(auth.authorized).toBe(false);
      if (!auth.authorized) {
        expect(auth.response.status).toBe(401);
      }
    });

    it("5. fails closed if Redis misses and database becomes unavailable after logout", async () => {
      const errSpy = jest.spyOn(console, "error").mockImplementation(() => {});
      process.env.DATABASE_URL = "postgresql://user:pass@localhost:5432/greenstar";
      process.env.UPSTASH_REDIS_REST_URL = "https://redis.invalid";
      process.env.UPSTASH_REDIS_REST_TOKEN = "token";

      const token = createAdminSessionToken()!;
      const session = verifyAdminSessionToken(token)!;

      // Redis responds cleanly with a cache miss (e.g. post-eviction), DB fails
      mockRedisGet.mockResolvedValue(null);
      mockRevokedFindUnique.mockRejectedValue(new Error("Connection terminated"));

      await expect(isAdminSessionRevoked(session.jti)).resolves.toBe(true);
      errSpy.mockRestore();
    });

    it("6. refuses production auth, Redis-only revocation, and memory fallback when DATABASE_URL is absent", async () => {
      const errSpy = jest.spyOn(console, "error").mockImplementation(() => {});
      Object.defineProperty(process.env, "NODE_ENV", {
        value: "production",
        configurable: true,
      });

      const token = createAdminSessionToken()!;
      const session = verifyAdminSessionToken(token)!;

      // Neither DB nor Redis configured in production
      expect(isAdminAuthConfigured()).toBe(false);
      await expect(revokeAdminSession(session)).rejects.toThrow(
        "DATABASE_URL is required in production for durable session revocation."
      );
      await expect(isAdminSessionRevoked(session.jti)).resolves.toBe(true);

      // Redis-only without PostgreSQL is ALSO non-durable and rejected in production
      process.env.UPSTASH_REDIS_REST_URL = "https://redis.invalid";
      process.env.UPSTASH_REDIS_REST_TOKEN = "token";
      expect(isAdminAuthConfigured()).toBe(false);
      await expect(revokeAdminSession(session)).rejects.toThrow(
        "DATABASE_URL is required in production for durable session revocation."
      );
      await expect(isAdminSessionRevoked(session.jti)).resolves.toBe(true);

      errSpy.mockRestore();
    });
  });
});
