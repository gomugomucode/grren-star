export {
  consumeAiQuota,
  consumeRateLimit,
  getClientIp,
  hashIp,
  isRedisRateLimitConfigured,
  resetAllRateLimits as resetInMemoryLimits,
} from "@/lib/rate-limit";

import { isBurstRateLimitedInMemory } from "@/lib/rate-limit";

export function isBurstRateLimited(ipHash: string, now = Date.now()): boolean {
  return isBurstRateLimitedInMemory(ipHash, 20, 60, now);
}
