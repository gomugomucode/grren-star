import { createHash } from "node:crypto";
import { Redis } from "@upstash/redis";

const FALLBACK_CLIENT_IP = "unknown";
const IP_TOKEN_PATTERN = /^[0-9a-fA-F:.]{2,64}$/;

type FixedWindowBucket = {
  count: number;
  resetAtMs: number;
};

type DailyBucket = {
  count: number;
  expiresAtMs: number;
};

const fixedWindowStore = new Map<string, FixedWindowBucket>();
const dailyInMemoryStore = new Map<string, DailyBucket>();
const dedupeInMemoryStore = new Map<string, number>();

let cachedRedisClient: Redis | null = null;
let warnedInMemoryFallback = false;
let warnedMissingSalt = false;

export function isRedisRateLimitConfigured(): boolean {
  return Boolean(
    process.env.UPSTASH_REDIS_REST_URL?.trim() &&
      process.env.UPSTASH_REDIS_REST_TOKEN?.trim()
  );
}

export function getRedisClient(): Redis | null {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (!url || !token) {
    return null;
  }

  if (!cachedRedisClient) {
    cachedRedisClient = new Redis({ url, token });
  }

  return cachedRedisClient;
}

function warnMemoryFallbackOnce(reason: string): void {
  if (process.env.NODE_ENV === "production" && !warnedInMemoryFallback) {
    warnedInMemoryFallback = true;
    console.warn(
      `[RateLimit] ${reason}. Using process-local in-memory store (not shared across serverless instances).`
    );
  }
}

function normalizeIpToken(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const candidate = raw.trim().replace(/^\[|\]$/g, "");
  if (!candidate || candidate.length > 64) return null;
  if (!IP_TOKEN_PATTERN.test(candidate)) return null;
  return candidate.toLowerCase();
}

/**
 * Extracts client IP preferring single-value edge headers over user-spoofable left-side XFF hops.
 * For X-Forwarded-For, selects the rightmost proxy-appended hop rather than the spoofable leftmost hop.
 */
export function getClientIp(request: Request): string {
  const edgeHeaders = ["x-vercel-forwarded-for", "cf-connecting-ip", "x-real-ip"];
  for (const headerName of edgeHeaders) {
    const token = normalizeIpToken(request.headers.get(headerName));
    if (token) return token;
  }

  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    const hops = forwardedFor
      .split(",")
      .map((entry) => normalizeIpToken(entry))
      .filter((entry): entry is string => entry !== null);

    if (hops.length > 0) {
      return hops[hops.length - 1];
    }
  }

  return FALLBACK_CLIENT_IP;
}

export function hashIp(ip: string): string {
  const salt = process.env.IP_HASH_SALT?.trim() || process.env.ADMIN_SESSION_SECRET?.trim() || "";
  if (process.env.NODE_ENV === "production" && !salt && !warnedMissingSalt) {
    warnedMissingSalt = true;
    console.warn("[RateLimit] IP_HASH_SALT is not set; IP hashes use an empty salt.");
  }
  return createHash("sha256").update(`${ip}:${salt}`).digest("hex");
}

export function hashPayloadFingerprint(parts: readonly string[]): string {
  return createHash("sha256").update(parts.join("\u001f")).digest("hex");
}

function consumeInMemoryFixedWindow(
  bucketKey: string,
  limit: number,
  windowSec: number,
  nowMs = Date.now()
): { allowed: boolean; count: number; remaining: number; retryAfterSec: number } {
  if (fixedWindowStore.size > 2000) {
    for (const [key, bucket] of fixedWindowStore.entries()) {
      if (bucket.resetAtMs <= nowMs) {
        fixedWindowStore.delete(key);
      }
    }
  }

  const windowMs = windowSec * 1000;
  const existing = fixedWindowStore.get(bucketKey);
  if (!existing || existing.resetAtMs <= nowMs) {
    fixedWindowStore.set(bucketKey, { count: 1, resetAtMs: nowMs + windowMs });
    return {
      allowed: true,
      count: 1,
      remaining: Math.max(0, limit - 1),
      retryAfterSec: 0,
    };
  }

  if (existing.count >= limit) {
    return {
      allowed: false,
      count: existing.count,
      remaining: 0,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAtMs - nowMs) / 1000)),
    };
  }

  existing.count += 1;
  return {
    allowed: true,
    count: existing.count,
    remaining: Math.max(0, limit - existing.count),
    retryAfterSec: 0,
  };
}

export type RateLimitResult = {
  allowed: boolean;
  count: number;
  remaining: number;
  retryAfterSec: number;
  backend: "redis" | "memory";
  distributed: boolean;
};

export async function consumeRateLimit({
  namespace,
  key,
  limit,
  windowSec,
  nowMs = Date.now(),
}: {
  namespace: string;
  key: string;
  limit: number;
  windowSec: number;
  nowMs?: number;
}): Promise<RateLimitResult> {
  const bucketIndex = Math.floor(nowMs / (windowSec * 1000));
  const fullKey = `rl:${namespace}:${bucketIndex}:${key}`;
  const redis = getRedisClient();

  if (redis) {
    try {
      const pipeline = redis.pipeline();
      pipeline.incr(fullKey);
      pipeline.expire(fullKey, windowSec + 5);
      const results = await pipeline.exec<[number, number]>();
      const count = Number(results[0]);
      if (!Number.isFinite(count)) {
        throw new Error("Invalid Redis INCR count");
      }

      const allowed = count <= limit;
      const windowEndMs = (bucketIndex + 1) * windowSec * 1000;
      return {
        allowed,
        count,
        remaining: Math.max(0, limit - count),
        retryAfterSec: allowed ? 0 : Math.max(1, Math.ceil((windowEndMs - nowMs) / 1000)),
        backend: "redis",
        distributed: true,
      };
    } catch {
      warnMemoryFallbackOnce("Upstash Redis unavailable for rate limiting");
    }
  } else {
    warnMemoryFallbackOnce("Upstash Redis is not configured");
  }

  const local = consumeInMemoryFixedWindow(fullKey, limit, windowSec, nowMs);
  return {
    ...local,
    backend: "memory",
    distributed: false,
  };
}

export async function claimSubmissionFingerprint({
  namespace,
  fingerprint,
  ttlSec = 60,
  nowMs = Date.now(),
}: {
  namespace: string;
  fingerprint: string;
  ttlSec?: number;
  nowMs?: number;
}): Promise<{ isDuplicate: boolean; backend: "redis" | "memory" }> {
  const key = `dedupe:${namespace}:${fingerprint}`;
  const redis = getRedisClient();

  if (redis) {
    try {
      const result = await redis.set(key, "1", { ex: ttlSec, nx: true });
      return {
        isDuplicate: result !== "OK",
        backend: "redis",
      };
    } catch {
      warnMemoryFallbackOnce("Upstash Redis unavailable for duplicate guard");
    }
  }

  if (dedupeInMemoryStore.size > 2000) {
    for (const [k, exp] of dedupeInMemoryStore.entries()) {
      if (exp <= nowMs) {
        dedupeInMemoryStore.delete(k);
      }
    }
  }

  const existingExp = dedupeInMemoryStore.get(key);
  if (existingExp && existingExp > nowMs) {
    return { isDuplicate: true, backend: "memory" };
  }

  dedupeInMemoryStore.set(key, nowMs + ttlSec * 1000);
  return { isDuplicate: false, backend: "memory" };
}

export async function releaseSubmissionFingerprint(
  namespace: string,
  fingerprint: string
): Promise<void> {
  const key = `dedupe:${namespace}:${fingerprint}`;
  dedupeInMemoryStore.delete(key);

  const redis = getRedisClient();
  if (redis) {
    try {
      await redis.del(key);
    } catch {
      // Best-effort release
    }
  }
}

export function getUtcDayBounds(now = new Date()): {
  dayKey: string;
  endOfDayMs: number;
  endOfDaySec: number;
} {
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth();
  const day = now.getUTCDate();
  const endOfDayMs = Date.UTC(year, month, day + 1, 0, 0, 0, 0);
  const dayKey = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  return {
    dayKey,
    endOfDayMs,
    endOfDaySec: Math.floor(endOfDayMs / 1000),
  };
}

export function incrDailyInMemory(key: string, endOfDayMs: number, nowMs: number): number {
  if (dailyInMemoryStore.size > 2000) {
    for (const [k, bucket] of dailyInMemoryStore.entries()) {
      if (bucket.expiresAtMs <= nowMs) {
        dailyInMemoryStore.delete(k);
      }
    }
  }

  const existing = dailyInMemoryStore.get(key);
  if (!existing || existing.expiresAtMs <= nowMs) {
    dailyInMemoryStore.set(key, { count: 1, expiresAtMs: endOfDayMs });
    return 1;
  }

  existing.count += 1;
  return existing.count;
}

export async function consumeAiQuota({
  ipHash,
  perIpPerDay,
  globalPerDay,
}: {
  ipHash: string;
  perIpPerDay: number;
  globalPerDay: number;
}): Promise<{ allowed: boolean; backend: "redis" | "memory" }> {
  const now = new Date();
  const nowMs = now.getTime();
  const { dayKey, endOfDayMs, endOfDaySec } = getUtcDayBounds(now);
  const ipKey = `chat:ai:ip:${dayKey}:${ipHash}`;
  const globalKey = `chat:ai:global:${dayKey}`;

  const redis = getRedisClient();

  if (redis) {
    try {
      const ipPipeline = redis.pipeline();
      ipPipeline.incr(ipKey);
      ipPipeline.expireat(ipKey, endOfDaySec);
      const ipResults = await ipPipeline.exec<[number, number]>();
      const ipCount = Number(ipResults[0]);
      if (!Number.isFinite(ipCount)) throw new Error("Invalid Redis INCR response.");
      if (ipCount > perIpPerDay) {
        return { allowed: false, backend: "redis" };
      }

      const globalPipeline = redis.pipeline();
      globalPipeline.incr(globalKey);
      globalPipeline.expireat(globalKey, endOfDaySec);
      const globalResults = await globalPipeline.exec<[number, number]>();
      const globalCount = Number(globalResults[0]);
      if (!Number.isFinite(globalCount)) throw new Error("Invalid Redis INCR response.");
      if (globalCount > globalPerDay) {
        return { allowed: false, backend: "redis" };
      }

      return { allowed: true, backend: "redis" };
    } catch {
      warnMemoryFallbackOnce("Upstash Redis unavailable for AI daily quota");
    }
  }

  const ipCount = incrDailyInMemory(ipKey, endOfDayMs, nowMs);
  if (ipCount > perIpPerDay) {
    return { allowed: false, backend: "memory" };
  }

  const globalCount = incrDailyInMemory(globalKey, endOfDayMs, nowMs);
  if (globalCount > globalPerDay) {
    return { allowed: false, backend: "memory" };
  }

  return { allowed: true, backend: "memory" };
}

export function isBurstRateLimitedInMemory(
  ipHash: string,
  limit = 20,
  windowSec = 60,
  nowMs = Date.now()
): boolean {
  return !consumeInMemoryFixedWindow(`rl:legacy:${ipHash}`, limit, windowSec, nowMs).allowed;
}

export function resetAllRateLimits(): void {
  fixedWindowStore.clear();
  dailyInMemoryStore.clear();
  dedupeInMemoryStore.clear();
  cachedRedisClient = null;
}
