const TURNSTILE_VERIFY_URL =
  "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const TURNSTILE_TIMEOUT_MS = 4000;

export function isTurnstileConfigured(): boolean {
  return Boolean(process.env.TURNSTILE_SECRET_KEY?.trim());
}

export async function verifyTurnstileToken({
  token,
  remoteIp,
}: {
  token?: string;
  remoteIp?: string;
}): Promise<{ required: boolean; ok: boolean; reason?: string }> {
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();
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

    const payload = (await res.json()) as { success?: unknown };
    return payload.success === true
      ? { required: true, ok: true }
      : { required: true, ok: false, reason: "verification-failed" };
  } catch {
    return { required: true, ok: false, reason: "verification-error" };
  }
}
