import {
  createHash,
  createHmac,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export const ADMIN_SESSION_COOKIE = "gs_admin_session";
const SESSION_TTL_SECONDS = 8 * 60 * 60; // 8 hours

export type AdminSession = {
  sub: "admin";
  iat: number;
  exp: number;
  jti: string;
};

function getSessionSecret(): string | null {
  const secret = process.env.ADMIN_SESSION_SECRET?.trim();
  if (!secret || secret.length < 16) {
    return null;
  }
  return secret;
}

export function isAdminAuthConfigured(): boolean {
  const hasSecret = getSessionSecret() !== null;
  const hasPassword = Boolean(
    process.env.ADMIN_PASSWORD_HASH?.trim() || process.env.ADMIN_PASSWORD?.trim()
  );
  return hasSecret && hasPassword;
}

function constantTimeStringMatch(a: string, b: string): boolean {
  const digestA = createHash("sha256").update(a).digest();
  const digestB = createHash("sha256").update(b).digest();
  return timingSafeEqual(digestA, digestB);
}

export function createScryptPasswordHash(password: string): string {
  const saltHex = randomBytes(16).toString("hex");
  const hashHex = scryptSync(password, saltHex, 64).toString("hex");
  return `scrypt$${saltHex}$${hashHex}`;
}

export function verifyAdminPassword(candidate: string): boolean {
  if (!candidate) return false;

  const configuredHash = process.env.ADMIN_PASSWORD_HASH?.trim();
  if (configuredHash) {
    const parts = configuredHash.split("$");
    if (parts.length !== 3 || parts[0] !== "scrypt") {
      return false;
    }
    const [, saltHex, expectedHex] = parts;
    if (!saltHex || !expectedHex) return false;
    try {
      const expected = Buffer.from(expectedHex, "hex");
      const actual = scryptSync(candidate, saltHex, expected.length);
      return expected.length > 0 && expected.length === actual.length && timingSafeEqual(expected, actual);
    } catch {
      return false;
    }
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

export function createAdminSessionToken(nowSec = Math.floor(Date.now() / 1000)): string | null {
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
      return decodeURIComponent(pair.slice(eqIndex + 1).trim());
    }
  }
  return null;
}

export async function getAdminSession(): Promise<AdminSession | null> {
  if (!isAdminAuthConfigured()) return null;
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
  return verifyAdminSessionToken(token);
}

export function getAdminSessionFromRequest(request: Request): AdminSession | null {
  if (!isAdminAuthConfigured()) return null;
  const token = parseCookieHeader(request.headers.get("cookie"), ADMIN_SESSION_COOKIE);
  return verifyAdminSessionToken(token);
}

export function requireAdminRequest(
  request: Request
): { authorized: true; session: AdminSession } | { authorized: false; response: NextResponse } {
  if (!isAdminAuthConfigured()) {
    return {
      authorized: false,
      response: NextResponse.json(
        {
          success: false,
          message: "Admin authentication is not configured on the server.",
        },
        { status: 503 }
      ),
    };
  }

  const session = getAdminSessionFromRequest(request);
  if (!session) {
    return {
      authorized: false,
      response: NextResponse.json(
        { success: false, message: "Authentication required." },
        { status: 401 }
      ),
    };
  }

  return { authorized: true, session };
}

export function verifySameOriginRequest(request: Request): boolean {
  const hostHeader =
    request.headers.get("x-forwarded-host") || request.headers.get("host");
  const expectedHost = hostHeader?.split(",")[0]?.trim().toLowerCase();

  const origin = request.headers.get("origin");
  if (origin) {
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

  // Same-origin non-browser/fetch calls without Origin/Referer must still match JSON content-type on mutations
  return true;
}

export function getAdminCookieOptions(maxAge = SESSION_TTL_SECONDS) {
  return {
    name: ADMIN_SESSION_COOKIE,
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge,
  };
}
