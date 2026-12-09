import {
  createHash,
  createHmac,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getPrismaClient, isDatabaseConfigured } from "@/lib/prisma";
import { getRedisClient, isRedisRateLimitConfigured } from "@/lib/rate-limit";

export const ADMIN_SESSION_COOKIE = "gs_admin_session";
export const MIN_SESSION_SECRET_LENGTH = 32;
const SESSION_TTL_SECONDS = 8 * 60 * 60; // 8 hours
const REVOKED_SESSION_REDIS_PREFIX = "gs:admin:revoked:";

const WEAK_SECRET_PATTERN =
  /(changeme|change-me|default|dev-secret|dev_secret|development|example|placeholder|replace-me|your-secret|test-admin-secret|test-secret|secret123|12345678)/i;

const revokedInMemorySessions = new Map<string, number>();

export type AdminSession = {
  sub: "admin";
  iat: number;
  exp: number;
  jti: string;
};

function isProductionEnv(): boolean {
  return process.env.NODE_ENV === "production";
}

function isStrongSessionSecret(secret: string | undefined): secret is string {
  if (!secret) return false;
  const trimmed = secret.trim();
  if (trimmed.length < MIN_SESSION_SECRET_LENGTH) return false;
  if (new Set(trimmed).size < 8) return false;
  if (isProductionEnv() && WEAK_SECRET_PATTERN.test(trimmed)) {
    return false;
  }
  return true;
}

function getSessionSecret(): string | null {
  const secret = process.env.ADMIN_SESSION_SECRET?.trim();
  if (!isStrongSessionSecret(secret)) {
    return null;
  }
  return secret;
}

function parseScryptPasswordHash(
  rawHash: string | undefined
): { saltHex: string; expectedHex: string } | null {
  if (!rawHash) return null;
  const match = rawHash
    .trim()
    .match(/^scrypt([:$])([0-9a-f]{32,128})\1([0-9a-f]{64,256})$/i);
  if (!match) {
    return null;
  }
  return { saltHex: match[2], expectedHex: match[3] };
}

export function getAdminAuthMisconfigurationReason(): string | null {
  const secret = process.env.ADMIN_SESSION_SECRET?.trim();
  if (!secret) {
    return "ADMIN_SESSION_SECRET is missing.";
  }
  if (!isStrongSessionSecret(secret)) {
    return isProductionEnv()
      ? "ADMIN_SESSION_SECRET is missing, shorter than 32 characters, low-entropy, or uses a placeholder value."
      : "ADMIN_SESSION_SECRET must be at least 32 characters with sufficient entropy.";
  }

  const rawHash = process.env.ADMIN_PASSWORD_HASH?.trim();
  if (rawHash) {
    if (!parseScryptPasswordHash(rawHash)) {
      return "ADMIN_PASSWORD_HASH must use valid scrypt:<saltHex>:<hashHex> formatting.";
    }
    if (isProductionEnv() && !isDatabaseConfigured()) {
      return "DATABASE_URL is required in production as the authoritative admin session revocation store.";
    }
    return null;
  }

  if (isProductionEnv()) {
    return "ADMIN_PASSWORD_HASH is required in production (plaintext ADMIN_PASSWORD is not accepted).";
  }

  const plainPassword = process.env.ADMIN_PASSWORD?.trim();
  if (!plainPassword) {
    return "Set ADMIN_PASSWORD_HASH (recommended) or ADMIN_PASSWORD.";
  }

  return null;
}

export function isAdminAuthConfigured(): boolean {
  return getAdminAuthMisconfigurationReason() === null;
}

function constantTimeStringMatch(a: string, b: string): boolean {
  const digestA = createHash("sha256").update(a).digest();
  const digestB = createHash("sha256").update(b).digest();
  return timingSafeEqual(digestA, digestB);
}

export function createScryptPasswordHash(password: string): string {
  const saltHex = randomBytes(16).toString("hex");
  const hashHex = scryptSync(password, saltHex, 64).toString("hex");
  return `scrypt:${saltHex}:${hashHex}`;
}

export function verifyAdminPassword(candidate: string): boolean {
  if (!candidate) return false;

  const rawHash = process.env.ADMIN_PASSWORD_HASH?.trim();
  if (rawHash) {
    const parsedHash = parseScryptPasswordHash(rawHash);
    if (!parsedHash) {
      return false;
    }
    try {
      const expected = Buffer.from(parsedHash.expectedHex, "hex");
      const actual = scryptSync(candidate, parsedHash.saltHex, expected.length);
      return (
        expected.length > 0 &&
        expected.length === actual.length &&
        timingSafeEqual(expected, actual)
      );
    } catch {
      return false;
    }
  }

  // Production fails closed without ADMIN_PASSWORD_HASH; never accept plaintext dev passwords in production.
  if (isProductionEnv()) {
    return false;
  }

  const configuredPassword = process.env.ADMIN_PASSWORD?.trim();
  if (!configuredPassword) {
    return false;
  }

  return constantTimeStringMatch(candidate, configuredPassword);
}

function signPayload(encodedPayload: string, secret: string): string {
  return createHmac("sha256", secret).update(encodedPayload).digest("base64url");
}

export function createAdminSessionToken(
  nowSec = Math.floor(Date.now() / 1000)
): string | null {
  const secret = getSessionSecret();
  if (!secret) return null;

  const payload: AdminSession = {
    sub: "admin",
    iat: nowSec,
    exp: nowSec + SESSION_TTL_SECONDS,
    jti: randomBytes(16).toString("hex"),
  };

  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const signature = signPayload(encoded, secret);
  return `${encoded}.${signature}`;
}

function pruneInMemoryRevocations(nowSec = Math.floor(Date.now() / 1000)): void {
  if (revokedInMemorySessions.size <= 500) return;
  for (const [jti, exp] of revokedInMemorySessions.entries()) {
    if (exp <= nowSec) {
      revokedInMemorySessions.delete(jti);
    }
  }
}

export function resetInMemoryRevokedSessions(): void {
  revokedInMemorySessions.clear();
}

export async function revokeAdminSession(session: AdminSession): Promise<void> {
  const nowSec = Math.floor(Date.now() / 1000);
  const ttlSec = Math.max(1, session.exp - nowSec);

  pruneInMemoryRevocations(nowSec);
  revokedInMemorySessions.set(session.jti, session.exp);

  const hasDb = isDatabaseConfigured();
  const hasRedis = isRedisRateLimitConfigured();

  if (isProductionEnv() && !hasDb) {
    console.error(
      "[AdminAuth] Refusing logout revocation in production without authoritative PostgreSQL (DATABASE_URL)."
    );
    throw new Error("DATABASE_URL is required in production for durable session revocation.");
  }

  const persistenceErrors: string[] = [];
  let redisPersisted = false;
  let dbPersisted = false;

  if (hasRedis) {
    const redis = getRedisClient();
    if (redis) {
      try {
        await redis.set(`${REVOKED_SESSION_REDIS_PREFIX}${session.jti}`, "1", {
          ex: ttlSec,
        });
        redisPersisted = true;
      } catch (error) {
        const msg = error instanceof Error ? error.message : "Redis error";
        persistenceErrors.push(`redis: ${msg}`);
      }
    } else {
      persistenceErrors.push("redis: client unavailable");
    }
  }

  if (hasDb) {
    const prisma = getPrismaClient();
    const table = (
      prisma as { revokedAdminSession?: { upsert: (args: unknown) => Promise<unknown> } } | null
    )?.revokedAdminSession;
    if (table) {
      try {
        await table.upsert({
          where: { jti: session.jti },
          update: { expiresAt: new Date(session.exp * 1000) },
          create: {
            jti: session.jti,
            expiresAt: new Date(session.exp * 1000),
          },
        });
        dbPersisted = true;
      } catch (error) {
        const msg = error instanceof Error ? error.message : "Database error";
        persistenceErrors.push(`db: ${msg}`);
      }
    } else {
      persistenceErrors.push("db: revokedAdminSession model is unavailable");
    }
  }

  if (persistenceErrors.length > 0) {
    console.error(
      `[AdminAuth] Session revocation persistence issue: ${persistenceErrors.join("; ")}`
    );
  }

  // PostgreSQL is authoritative whenever configured: Redis success alone must not mask DB failure.
  if (hasDb && !dbPersisted) {
    throw new Error("Unable to persist session revocation.");
  }
  if (!hasDb && hasRedis && !redisPersisted) {
    throw new Error("Unable to persist session revocation.");
  }
}

export async function isAdminSessionRevoked(
  jti: string,
  nowSec = Math.floor(Date.now() / 1000)
): Promise<boolean> {
  if (!/^[0-9a-fA-F]{16,64}$/.test(jti)) {
    return true;
  }

  const hasDb = isDatabaseConfigured();
  const hasRedis = isRedisRateLimitConfigured();

  // Production requires PostgreSQL as the authoritative durable store (Redis-only or memory-only fails closed).
  if (isProductionEnv() && !hasDb) {
    console.error(
      "[AdminAuth] Failing closed: PostgreSQL (DATABASE_URL) is required in production for session revocation."
    );
    return true;
  }

  const memExp = revokedInMemorySessions.get(jti);
  if (typeof memExp === "number") {
    if (memExp > nowSec) {
      return true;
    }
    revokedInMemorySessions.delete(jti);
  }

  let redisHealthy = false;
  if (hasRedis) {
    const redis = getRedisClient();
    if (redis) {
      try {
        const found = await redis.get<string | number>(
          `${REVOKED_SESSION_REDIS_PREFIX}${jti}`
        );
        redisHealthy = true;
        if (found !== null && found !== undefined) {
          revokedInMemorySessions.set(jti, nowSec + SESSION_TTL_SECONDS);
          return true;
        }
      } catch (error) {
        const msg = error instanceof Error ? error.message : "Redis lookup failed";
        console.error(`[AdminAuth] Redis revocation check failed: ${msg}`);
      }
    }
  }

  // When DATABASE_URL is configured, PostgreSQL is authoritative — never accept a Redis miss if DB is unreachable.
  if (hasDb) {
    const prisma = getPrismaClient();
    const table = (
      prisma as {
        revokedAdminSession?: {
          findUnique: (args: unknown) => Promise<{ jti: string } | null>;
        };
      } | null
    )?.revokedAdminSession;

    if (!table) {
      console.error("[AdminAuth] Failing closed: PostgreSQL revocation table is unavailable.");
      return true;
    }

    try {
      const record = await table.findUnique({
        where: { jti },
        select: { jti: true },
      });
      if (record) {
        revokedInMemorySessions.set(jti, nowSec + SESSION_TTL_SECONDS);
        if (hasRedis) {
          const redis = getRedisClient();
          if (redis) {
            void redis
              .set(`${REVOKED_SESSION_REDIS_PREFIX}${jti}`, "1", {
                ex: SESSION_TTL_SECONDS,
              })
              .catch(() => {
                // Best-effort cache backfill when PostgreSQL confirms revocation
              });
          }
        }
        return true;
      }
      return false;
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Database lookup failed";
      console.error(`[AdminAuth] Failing closed on PostgreSQL revocation check: ${msg}`);
      return true;
    }
  }

  // Redis-only mode: fail closed if Redis cannot be verified.
  if (hasRedis && !redisHealthy) {
    return true;
  }

  return false;
}

export function verifyAdminSessionToken(
  token: string | undefined | null,
  nowSec = Math.floor(Date.now() / 1000)
): AdminSession | null {
  const secret = getSessionSecret();
  if (!secret || !token) return null;

  const dotIndex = token.indexOf(".");
  if (dotIndex <= 0 || dotIndex === token.length - 1) return null;

  const encoded = token.slice(0, dotIndex);
  const providedSig = token.slice(dotIndex + 1);
  const expectedSig = signPayload(encoded, secret);

  const providedBuf = Buffer.from(providedSig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (providedBuf.length !== expectedBuf.length || !timingSafeEqual(providedBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as Partial<AdminSession>;

    if (
      parsed.sub !== "admin" ||
      typeof parsed.iat !== "number" ||
      typeof parsed.exp !== "number" ||
      typeof parsed.jti !== "string" ||
      parsed.exp <= nowSec
    ) {
      return null;
    }

    const memExp = revokedInMemorySessions.get(parsed.jti);
    if (typeof memExp === "number" && memExp > nowSec) {
      return null;
    }

    return parsed as AdminSession;
  } catch {
    return null;
  }
}

function parseCookieHeader(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  const pairs = cookieHeader.split(";");
  for (const pair of pairs) {
    const eqIndex = pair.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = pair.slice(0, eqIndex).trim();
    if (key === name) {
      try {
        return decodeURIComponent(pair.slice(eqIndex + 1).trim());
      } catch {
        return null;
      }
    }
  }
  return null;
}

export async function getAdminSession(): Promise<AdminSession | null> {
  if (!isAdminAuthConfigured()) return null;
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
  const session = verifyAdminSessionToken(token);
  if (!session) return null;
  if (await isAdminSessionRevoked(session.jti)) {
    return null;
  }
  return session;
}

export async function getAdminSessionFromRequest(
  request: Request
): Promise<AdminSession | null> {
  if (!isAdminAuthConfigured()) return null;
  const token = parseCookieHeader(request.headers.get("cookie"), ADMIN_SESSION_COOKIE);
  const session = verifyAdminSessionToken(token);
  if (!session) return null;
  if (await isAdminSessionRevoked(session.jti)) {
    return null;
  }
  return session;
}

export function adminJsonResponse(
  body: Record<string, unknown>,
  init?: ResponseInit
): NextResponse {
  const headers = new Headers(init?.headers);
  headers.set("Cache-Control", "no-store, private");
  headers.set("Pragma", "no-cache");
  return NextResponse.json(body, {
    ...init,
    headers,
  });
}

export async function requireAdminRequest(
  request: Request
): Promise<
  { authorized: true; session: AdminSession } | { authorized: false; response: NextResponse }
> {
  if (!isAdminAuthConfigured()) {
    return {
      authorized: false,
      response: adminJsonResponse(
        {
          success: false,
          message: "Admin authentication is not configured on the server.",
        },
        { status: 503 }
      ),
    };
  }

  const session = await getAdminSessionFromRequest(request);
  if (!session) {
    return {
      authorized: false,
      response: adminJsonResponse(
        { success: false, message: "Authentication required." },
        { status: 401 }
      ),
    };
  }

  return { authorized: true, session };
}

export function verifySameOriginRequest(request: Request): boolean {
  const secFetchSite = request.headers.get("sec-fetch-site")?.trim().toLowerCase();
  if (secFetchSite && secFetchSite !== "same-origin" && secFetchSite !== "none") {
    return false;
  }

  const hostHeader =
    request.headers.get("x-forwarded-host") || request.headers.get("host");
  const expectedHost = hostHeader?.split(",")[0]?.trim().toLowerCase();

  const origin = request.headers.get("origin");
  if (origin) {
    if (origin.trim().toLowerCase() === "null") {
      return false;
    }
    try {
      const parsedOrigin = new URL(origin);
      if (expectedHost) {
        return parsedOrigin.host.toLowerCase() === expectedHost;
      }
      return parsedOrigin.host.toLowerCase() === new URL(request.url).host.toLowerCase();
    } catch {
      return false;
    }
  }

  const referer = request.headers.get("referer");
  if (referer) {
    try {
      const parsedReferer = new URL(referer);
      if (expectedHost) {
        return parsedReferer.host.toLowerCase() === expectedHost;
      }
      return parsedReferer.host.toLowerCase() === new URL(request.url).host.toLowerCase();
    } catch {
      return false;
    }
  }

  // Same-origin non-browser/fetch calls without Origin/Referer remain allowed when Sec-Fetch-Site isn't cross-site.
  return true;
}

export function hasJsonContentType(request: Request): boolean {
  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
  return contentType.includes("application/json");
}

export function shouldUseSecureAdminCookie(request?: Request): boolean {
  if (!isProductionEnv()) return false;
  if (!request) return true;

  const forwardedProto = request.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim()
    .toLowerCase();
  if (forwardedProto) {
    return forwardedProto === "https";
  }

  try {
    return new URL(request.url).protocol === "https:";
  } catch {
    return true;
  }
}

export function getAdminCookieOptions(
  maxAge = SESSION_TTL_SECONDS,
  request?: Request
) {
  return {
    name: ADMIN_SESSION_COOKIE,
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    secure: shouldUseSecureAdminCookie(request),
    maxAge,
  };
}
