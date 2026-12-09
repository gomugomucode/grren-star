const TURNSTILE_VERIFY_URL =
  "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const TURNSTILE_TIMEOUT_MS = 4000;

export type TurnstileMisconfigurationReason =
  | "missing-both-keys"
  | "missing-site-key"
  | "missing-secret-key";

export type TurnstileClientConfig = {
  enabled: boolean;
  siteKey: string;
  misconfigured: boolean;
  misconfigurationReason?: TurnstileMisconfigurationReason;
};

function isProductionEnv(): boolean {
  return process.env.NODE_ENV === "production";
}

export function getTurnstileSiteKey(): string {
  return process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() || "";
}

export function isTurnstileConfigured(): boolean {
  return Boolean(process.env.TURNSTILE_SECRET_KEY?.trim());
}

export function getTurnstileClientConfig(): TurnstileClientConfig {
  const siteKey = getTurnstileSiteKey();
  const hasSecret = isTurnstileConfigured();

  if (hasSecret && !siteKey) {
    console.error(
      "[Security][Turnstile] TURNSTILE_SECRET_KEY is configured without NEXT_PUBLIC_TURNSTILE_SITE_KEY."
    );
    return {
      enabled: false,
      siteKey: "",
      misconfigured: true,
      misconfigurationReason: "missing-site-key",
    };
  }

  if (!hasSecret && siteKey) {
    console.error(
      "[Security][Turnstile] NEXT_PUBLIC_TURNSTILE_SITE_KEY is configured without TURNSTILE_SECRET_KEY."
    );
    return {
      enabled: false,
      siteKey: "",
      misconfigured: true,
      misconfigurationReason: "missing-secret-key",
    };
  }

  if (hasSecret && siteKey) {
    return {
      enabled: true,
      siteKey,
      misconfigured: false,
    };
  }

  // In production, omitting both Turnstile keys is treated as a fail-closed misconfiguration.
  if (isProductionEnv()) {
    console.error(
      "[Security][Turnstile] Both NEXT_PUBLIC_TURNSTILE_SITE_KEY and TURNSTILE_SECRET_KEY are missing in production."
    );
    return {
      enabled: false,
      siteKey: "",
      misconfigured: true,
      misconfigurationReason: "missing-both-keys",
    };
  }

  return {
    enabled: false,
    siteKey: "",
    misconfigured: false,
  };
}

export function getTurnstileFailureMessage(reason?: string): string {
  switch (reason) {
    case "missing-token":
      return "Please complete the security check before submitting.";
    case "token-expired":
      return "Your security check expired or was already used. Please complete it again.";
    case "verification-timeout":
      return "Security verification timed out. Please complete the check and try again.";
    case "missing-both-keys":
    case "missing-site-key":
    case "missing-secret-key":
      return "Bot verification is misconfigured on this server. Please call or WhatsApp us directly.";
    default:
      return "Bot verification failed. Please complete the security check and try again.";
  }
}

export function isTurnstileConfigErrorReason(reason?: string): boolean {
  return (
    reason === "missing-both-keys" ||
    reason === "missing-site-key" ||
    reason === "missing-secret-key"
  );
}

export async function verifyTurnstileToken({
  token,
  remoteIp,
}: {
  token?: string;
  remoteIp?: string;
}): Promise<{ required: boolean; ok: boolean; reason?: string }> {
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();
  const siteKey = getTurnstileSiteKey();

  if (isProductionEnv()) {
    if (!secret && !siteKey) {
      console.error(
        "[Security][Turnstile] Rejecting production submission: neither NEXT_PUBLIC_TURNSTILE_SITE_KEY nor TURNSTILE_SECRET_KEY is configured."
      );
      return { required: true, ok: false, reason: "missing-both-keys" };
    }
    if (!secret && siteKey) {
      console.error(
        "[Security][Turnstile] Rejecting production submission: TURNSTILE_SECRET_KEY is missing while NEXT_PUBLIC_TURNSTILE_SITE_KEY is set."
      );
      return { required: true, ok: false, reason: "missing-secret-key" };
    }
    if (secret && !siteKey) {
      console.error(
        "[Security][Turnstile] Rejecting production submission: NEXT_PUBLIC_TURNSTILE_SITE_KEY is missing while TURNSTILE_SECRET_KEY is set."
      );
      return { required: true, ok: false, reason: "missing-site-key" };
    }
  }

  if (!secret) {
    return { required: false, ok: true };
  }

  const trimmedToken = token?.trim();
  if (!trimmedToken || trimmedToken.length > 2048) {
    return { required: true, ok: false, reason: "missing-token" };
  }

  try {
    const body = new URLSearchParams({
      secret,
      response: trimmedToken,
      ...(remoteIp && remoteIp !== "unknown" ? { remoteip: remoteIp } : {}),
    });

    const res = await fetch(TURNSTILE_VERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
      signal: AbortSignal.timeout(TURNSTILE_TIMEOUT_MS),
    });

    if (!res.ok) {
      return { required: true, ok: false, reason: `http-${res.status}` };
    }

    const payload = (await res.json()) as {
      success?: unknown;
      "error-codes"?: unknown;
    };

    if (payload.success === true) {
      return { required: true, ok: true };
    }

    const errorCodes = Array.isArray(payload["error-codes"])
      ? payload["error-codes"].filter((code): code is string => typeof code === "string")
      : [];

    if (errorCodes.includes("timeout-or-duplicate")) {
      return { required: true, ok: false, reason: "token-expired" };
    }
    if (errorCodes.includes("invalid-input-response")) {
      return { required: true, ok: false, reason: "invalid-token" };
    }

    return { required: true, ok: false, reason: "verification-failed" };
  } catch (error) {
    const isTimeout =
      error instanceof Error &&
      (error.name === "TimeoutError" || error.name === "AbortError");
    return {
      required: true,
      ok: false,
      reason: isTimeout ? "verification-timeout" : "verification-error",
    };
  }
}
