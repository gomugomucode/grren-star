/**
 * @jest-environment node
 */
import {
  getTurnstileClientConfig,
  getTurnstileFailureMessage,
  isTurnstileConfigErrorReason,
  verifyTurnstileToken,
} from "@/lib/turnstile";

describe("turnstile server verification & config policy", () => {
  const originalEnv = process.env;
  const originalFetch = global.fetch;

  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env.TURNSTILE_SECRET_KEY;
    delete process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  });

  afterAll(() => {
    process.env = originalEnv;
    global.fetch = originalFetch;
  });

  it("permits local development/test without keys while marking production without keys as misconfigured", async () => {
    Object.assign(process.env, { NODE_ENV: "development" });
    expect(getTurnstileClientConfig()).toEqual({
      enabled: false,
      siteKey: "",
      misconfigured: false,
    });
    await expect(verifyTurnstileToken({ remoteIp: "127.0.0.1" })).resolves.toEqual({
      required: false,
      ok: true,
    });

    const errSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    Object.assign(process.env, { NODE_ENV: "production" });

    const prodConfig = getTurnstileClientConfig();
    expect(prodConfig).toEqual({
      enabled: false,
      siteKey: "",
      misconfigured: true,
      misconfigurationReason: "missing-both-keys",
    });

    const prodVerify = await verifyTurnstileToken({ remoteIp: "203.0.113.10" });
    expect(prodVerify).toEqual({
      required: true,
      ok: false,
      reason: "missing-both-keys",
    });
    expect(isTurnstileConfigErrorReason(prodVerify.reason)).toBe(true);
    errSpy.mockRestore();
  });

  it("rejects production when only TURNSTILE_SECRET_KEY is configured without site key", async () => {
    const errSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    Object.assign(process.env, {
      NODE_ENV: "production",
      TURNSTILE_SECRET_KEY: "secret-only",
    });

    const config = getTurnstileClientConfig();
    expect(config.enabled).toBe(false);
    expect(config.misconfigured).toBe(true);
    expect(config.misconfigurationReason).toBe("missing-site-key");
    expect(config.siteKey).toBe("");

    const verification = await verifyTurnstileToken({
      token: "valid-token",
      remoteIp: "203.0.113.10",
    });
    expect(verification).toEqual({
      required: true,
      ok: false,
      reason: "missing-site-key",
    });

    errSpy.mockRestore();
  });

  it("fails closed in production when site key is configured without secret key", async () => {
    const errSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    Object.assign(process.env, {
      NODE_ENV: "production",
      NEXT_PUBLIC_TURNSTILE_SITE_KEY: "0x4AAAAAAA_site_key",
    });

    const config = getTurnstileClientConfig();
    expect(config.misconfigured).toBe(true);
    expect(config.misconfigurationReason).toBe("missing-secret-key");

    const verification = await verifyTurnstileToken({
      token: "some-token",
      remoteIp: "203.0.113.10",
    });
    expect(verification).toEqual({
      required: true,
      ok: false,
      reason: "missing-secret-key",
    });
    expect(getTurnstileFailureMessage(verification.reason)).toMatch(/misconfigured/i);

    errSpy.mockRestore();
  });

  it("accepts valid Turnstile token when siteverify returns success=true", async () => {
    process.env.TURNSTILE_SECRET_KEY = "turnstile-secret";
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true }),
    }) as unknown as typeof fetch;

    const result = await verifyTurnstileToken({
      token: "valid-token",
      remoteIp: "203.0.113.20",
    });
    expect(result).toEqual({ required: true, ok: true });
  });

  it("distinguishes expired/duplicate tokens and timeout errors", async () => {
    process.env.TURNSTILE_SECRET_KEY = "turnstile-secret";

    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        success: false,
        "error-codes": ["timeout-or-duplicate"],
      }),
    }) as unknown as typeof fetch;

    const expired = await verifyTurnstileToken({ token: "used-token" });
    expect(expired).toEqual({ required: true, ok: false, reason: "token-expired" });
    expect(getTurnstileFailureMessage(expired.reason)).toMatch(/expired/i);

    const timeoutErr = new Error("Aborted due to timeout");
    timeoutErr.name = "TimeoutError";
    global.fetch = jest.fn().mockRejectedValue(timeoutErr) as unknown as typeof fetch;

    const timedOut = await verifyTurnstileToken({ token: "valid-token" });
    expect(timedOut).toEqual({
      required: true,
      ok: false,
      reason: "verification-timeout",
    });
    expect(getTurnstileFailureMessage(timedOut.reason)).toMatch(/timed out/i);
  });
});
