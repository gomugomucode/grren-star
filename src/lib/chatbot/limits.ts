import { createHash } from "node:crypto";
import { Redis } from "@upstash/redis";

const BURST_LIMIT_MAX_REQUESTS = 20;
const BURST_LIMIT_WINDOW_MS = 60_000;
const FALLBACK_CLIENT_IP = "unknown";

type WindowBucket = {
  count: number;
  resetAt: number;
};

type DailyBucket = {
  count: number;
  expiresAtMs: number;
};

// Note: In-memory counters and burst maps reset on cold starts and are not shared
// across serverless instances; configure UPSTASH_REDIS_REST_URL and
// UPSTASH_REDIS_REST_TOKEN in production for reliable shared enforcement.
const burstStore = new Map<string, WindowBucket>();
const dailyInMemoryStore = new Map<string, DailyBucket>();

let cachedRedisClient: Redis | null = null;

function getRedisClient(): Redis | null {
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

export function getClientIp(request: Request): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    const firstIp = forwardedFor.split(",")[0]?.trim();
    if (firstIp) return firstIp;
  }
  return FALLBACK_CLIENT_IP;
}

export function hashIp(ip: string): string {
  const salt = process.env.IP_HASH_SALT ?? "";
  return createHash("sha256").update(`${ip}:${salt}`).digest("hex");
}

export function isBurstRateLimited(ipHash: string, now = Date.now()): boolean {
  if (burstStore.size > 1000) {
    for (const [key, bucket] of burstStore.entries()) {
      if (bucket.resetAt <= now) {
        burstStore.delete(key);
      }
    }
  }

  const existing = burstStore.get(ipHash);
  if (!existing || existing.resetAt <= now) {
    burstStore.set(ipHash, {
      count: 1,
      resetAt: now + BURST_LIMIT_WINDOW_MS,
    });
    return false;
  }

  if (existing.count >= BURST_LIMIT_MAX_REQUESTS) {
    return true;
  }

  existing.count += 1;
  return false;
}

function getUtcDayBounds(now = new Date()): {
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

function incrDailyInMemory(key: string, endOfDayMs: number, nowMs: number): number {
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

async function incrDailyRedis(
  redis: Redis,
  key: string,
  endOfDaySec: number
): Promise<number> {
  const pipeline = redis.pipeline();
  pipeline.incr(key);
  pipeline.expireat(key, endOfDaySec);
  const results = await pipeline.exec<[number, number]>();
  const count = Number(results[0]);
  if (!Number.isFinite(count)) {
    throw new Error("Invalid Redis INCR response.");
  }
  return count;
}

export async function consumeAiQuota({
  ipHash,
  perIpPerDay,
  globalPerDay,
}: {
  ipHash: string;
  perIpPerDay: number;
  globalPerDay: number;
}): Promise<{ allowed: boolean }> {
  const now = new Date();
  const nowMs = now.getTime();
  const { dayKey, endOfDayMs, endOfDaySec } = getUtcDayBounds(now);
  const ipKey = `chat:ai:ip:${dayKey}:${ipHash}`;
  const globalKey = `chat:ai:global:${dayKey}`;

  const redis = getRedisClient();

  if (redis) {
    try {
      const ipCount = await incrDailyRedis(redis, ipKey, endOfDaySec);
      if (ipCount > perIpPerDay) {
        return { allowed: false };
      }

      const globalCount = await incrDailyRedis(redis, globalKey, endOfDaySec);
      if (globalCount > globalPerDay) {
        return { allowed: false };
      }

      return { allowed: true };
    } catch {
      // Fall back to in-memory counters if Redis is unreachable so requests still get keyword answers.
    }
  }

  const ipCount = incrDailyInMemory(ipKey, endOfDayMs, nowMs);
  if (ipCount > perIpPerDay) {
    return { allowed: false };
  }

  const globalCount = incrDailyInMemory(globalKey, endOfDayMs, nowMs);
  if (globalCount > globalPerDay) {
    return { allowed: false };
  }

  return { allowed: true };
}

export function resetInMemoryLimits(): void {
  burstStore.clear();
  dailyInMemoryStore.clear();
}
