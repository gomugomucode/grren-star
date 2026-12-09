import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import path from "node:path";

const PRIVATE_ASSET_ROOT = path.resolve(process.cwd(), "assets", "private");
const DEFAULT_ASSET_TTL_SECONDS = 300; // 5 minutes
const MIN_ASSET_SECRET_LENGTH = 32;

const WEAK_ASSET_SECRET_PATTERN =
  /(changeme|change-me|default|dev-secret|dev_secret|development|example|placeholder|replace-me|your-secret|test-admin-secret|test-secret|secret123|12345678)/i;

const ALLOWED_MIME_TYPES: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
};

function isStrongAssetSecret(secret: string | undefined): secret is string {
  if (!secret) return false;
  const trimmed = secret.trim();
  if (trimmed.length < MIN_ASSET_SECRET_LENGTH) return false;
  if (new Set(trimmed).size < 8) return false;
  if (process.env.NODE_ENV === "production" && WEAK_ASSET_SECRET_PATTERN.test(trimmed)) {
    return false;
  }
  return true;
}

// Strict key separation: never fall back to ADMIN_SESSION_SECRET.
// In local `next dev` (NODE_ENV === "development") only, generate an ephemeral per-process
// key when ASSET_SIGNING_SECRET is unset so diagrams render without exposing static files.
const globalForAssets = globalThis as typeof globalThis & {
  devAssetSecret?: string;
};

function getAssetSigningSecret(): string | null {
  const secret = process.env.ASSET_SIGNING_SECRET?.trim();
  if (isStrongAssetSecret(secret)) {
    return secret;
  }

  if (process.env.NODE_ENV === "development") {
    if (!globalForAssets.devAssetSecret) {
      globalForAssets.devAssetSecret = randomBytes(32).toString("base64url");
    }
    return globalForAssets.devAssetSecret;
  }

  return null;
}

export function isAssetSigningConfigured(): boolean {
  return getAssetSigningSecret() !== null;
}

export function normalizeAssetSegments(
  segments: readonly string[]
): string | null {
  if (!Array.isArray(segments) || segments.length === 0 || segments.length > 6) {
    return null;
  }

  for (const seg of segments) {
    if (
      typeof seg !== "string" ||
      !seg ||
      seg === "." ||
      seg === ".." ||
      seg.startsWith(".") ||
      seg.includes("/") ||
      seg.includes("\\") ||
      seg.includes("\0") ||
      !/^[a-zA-Z0-9._ -]+$/.test(seg)
    ) {
      return null;
    }
  }

  return segments.join("/");
}

export function resolvePrivateAssetPath(segments: readonly string[]): {
  ok: true;
  normalized: string;
  absolutePath: string;
  contentType: string;
  fileName: string;
} | {
  ok: false;
} {
  const normalized = normalizeAssetSegments(segments);
  if (!normalized) {
    return { ok: false };
  }

  const ext = path.extname(normalized).toLowerCase();
  const contentType = ALLOWED_MIME_TYPES[ext];
  if (!contentType) {
    return { ok: false };
  }

  const absolutePath = path.resolve(PRIVATE_ASSET_ROOT, ...segments);
  const rootPrefix = PRIVATE_ASSET_ROOT.endsWith(path.sep)
    ? PRIVATE_ASSET_ROOT
    : `${PRIVATE_ASSET_ROOT}${path.sep}`;
  if (!absolutePath.startsWith(rootPrefix)) {
    return { ok: false };
  }

  return {
    ok: true,
    normalized,
    absolutePath,
    contentType,
    fileName: path.basename(absolutePath),
  };
}

function signAssetPayload(
  normalizedPath: string,
  exp: number,
  secret: string
): string {
  return createHmac("sha256", secret)
    .update(`${normalizedPath}:${exp}`)
    .digest("base64url");
}

export function createSignedAssetUrl(
  relativeAssetPath: string,
  expiresInSec = DEFAULT_ASSET_TTL_SECONDS,
  nowSec = Math.floor(Date.now() / 1000)
): string | null {
  const secret = getAssetSigningSecret();
  if (!secret) return null;

  const segments = relativeAssetPath.split("/").filter(Boolean);
  const normalized = normalizeAssetSegments(segments);
  if (!normalized) return null;

  const clampedTtl = Math.max(10, Math.min(3600, Math.floor(expiresInSec)));
  const exp = nowSec + clampedTtl;
  const sig = signAssetPayload(normalized, exp, secret);
  const encodedPath = segments.map((s) => encodeURIComponent(s)).join("/");

  return `/api/assets/${encodedPath}?exp=${exp}&sig=${sig}`;
}

export function verifySignedAssetParams({
  normalizedPath,
  expParam,
  sigParam,
  nowSec = Math.floor(Date.now() / 1000),
}: {
  normalizedPath: string;
  expParam: string | null;
  sigParam: string | null;
  nowSec?: number;
}): { valid: true } | { valid: false; reason: "unconfigured" | "invalid" | "expired" } {
  const secret = getAssetSigningSecret();
  if (!secret) {
    return { valid: false, reason: "unconfigured" };
  }

  if (!expParam || !sigParam || !/^\d+$/.test(expParam)) {
    return { valid: false, reason: "invalid" };
  }

  const exp = Number.parseInt(expParam, 10);
  if (!Number.isSafeInteger(exp)) {
    return { valid: false, reason: "invalid" };
  }

  const expectedSig = signAssetPayload(normalizedPath, exp, secret);
  const providedBuf = Buffer.from(sigParam, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (
    providedBuf.length !== expectedBuf.length ||
    !timingSafeEqual(providedBuf, expectedBuf)
  ) {
    return { valid: false, reason: "invalid" };
  }

  if (exp <= nowSec) {
    return { valid: false, reason: "expired" };
  }

  return { valid: true };
}
