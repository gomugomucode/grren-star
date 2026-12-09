/**
 * @jest-environment node
 */
import {
  claimSubmissionFingerprint,
  consumeRateLimit,
  getClientIp,
  releaseSubmissionFingerprint,
  resetAllRateLimits,
} from "@/lib/rate-limit";

describe("rate-limit and client IP extraction", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    resetAllRateLimits();
    process.env = { ...originalEnv };
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it("prefers trusted single-value edge headers and ignores spoofed leftmost XFF IP", () => {
    const reqWithXff = new Request("http://localhost/api/leads", {
      headers: {
        "x-forwarded-for": "1.2.3.4, 198.51.100.77",
      },
    });
    expect(getClientIp(reqWithXff)).toBe("198.51.100.77");

    const reqWithEdge = new Request("http://localhost/api/leads", {
      headers: {
        "x-forwarded-for": "1.2.3.4",
        "x-vercel-forwarded-for": "203.0.113.10",
      },
    });
    expect(getClientIp(reqWithEdge)).toBe("203.0.113.10");

    const reqInvalidHeader = new Request("http://localhost/api/leads", {
      headers: {
        "x-forwarded-for": "invalid-ip-string-here",
      },
    });
    expect(getClientIp(reqInvalidHeader)).toBe("unknown");
  });

  it("enforces in-memory rate limits accurately without claiming distributed enforcement", async () => {
    const first = await consumeRateLimit({
      namespace: "leads:burst",
      key: "iphash1",
      limit: 2,
      windowSec: 60,
      nowMs: 1_000_000,
    });
    const second = await consumeRateLimit({
      namespace: "leads:burst",
      key: "iphash1",
      limit: 2,
      windowSec: 60,
      nowMs: 1_001_000,
    });
    const third = await consumeRateLimit({
      namespace: "leads:burst",
      key: "iphash1",
      limit: 2,
      windowSec: 60,
      nowMs: 1_002_000,
    });

    expect(first).toMatchObject({
      allowed: true,
      backend: "memory",
      distributed: false,
    });
    expect(second.allowed).toBe(true);
    expect(third.allowed).toBe(false);
    expect(third.retryAfterSec).toBeGreaterThan(0);
  });

  it("prevents duplicate submissions within TTL and allows retries after release", async () => {
    const first = await claimSubmissionFingerprint({
      namespace: "leads",
      fingerprint: "fp-123",
      ttlSec: 60,
      nowMs: 10_000,
    });
    const duplicate = await claimSubmissionFingerprint({
      namespace: "leads",
      fingerprint: "fp-123",
      ttlSec: 60,
      nowMs: 15_000,
    });

    expect(first.isDuplicate).toBe(false);
    expect(duplicate.isDuplicate).toBe(true);

    await releaseSubmissionFingerprint("leads", "fp-123");
    const afterRelease = await claimSubmissionFingerprint({
      namespace: "leads",
      fingerprint: "fp-123",
      ttlSec: 60,
      nowMs: 16_000,
    });
    expect(afterRelease.isDuplicate).toBe(false);
  });
});
