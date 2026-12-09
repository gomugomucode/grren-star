import { NextResponse } from "next/server";
import {
  createAdminSessionToken,
  getAdminCookieOptions,
  isAdminAuthConfigured,
  verifyAdminPassword,
  verifySameOriginRequest,
} from "@/lib/admin-auth";
import { AdminLoginSchema } from "@/lib/admin-validation";
import { consumeRateLimit, getClientIp, hashIp } from "@/lib/rate-limit";
import { parseJsonRequestBody } from "@/lib/validation";

const LOGIN_MAX_ATTEMPTS = 5;
const LOGIN_WINDOW_SEC = 15 * 60;

export async function POST(request: Request) {
  if (!verifySameOriginRequest(request)) {
    return NextResponse.json(
      { success: false, message: "Invalid request origin." },
      { status: 403 }
    );
  }

  if (!isAdminAuthConfigured()) {
    console.error("[/api/admin/login] Admin auth env vars are not configured.");
    return NextResponse.json(
      {
        success: false,
        message: "Admin login is not configured on this server.",
      },
      { status: 503 }
    );
  }

  const ipHash = hashIp(getClientIp(request));
  const rate = await consumeRateLimit({
    namespace: "admin:login",
    key: ipHash,
    limit: LOGIN_MAX_ATTEMPTS,
    windowSec: LOGIN_WINDOW_SEC,
  });

  if (!rate.allowed) {
    return NextResponse.json(
      {
        success: false,
        message: "Too many login attempts. Please wait 15 minutes before trying again.",
      },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSec) },
      }
    );
  }

  const parsedJson = await parseJsonRequestBody(request);
  if (!parsedJson.ok) {
    return NextResponse.json(
      { success: false, message: parsedJson.error },
      { status: 400 }
    );
  }

  const validation = AdminLoginSchema.safeParse(parsedJson.data);
  if (!validation.success) {
    return NextResponse.json(
      { success: false, message: "Please enter the admin password." },
      { status: 400 }
    );
  }

  if (!verifyAdminPassword(validation.data.password)) {
    return NextResponse.json(
      { success: false, message: "Invalid credentials." },
      { status: 401 }
    );
  }

  const token = createAdminSessionToken();
  if (!token) {
    return NextResponse.json(
      { success: false, message: "Unable to issue session." },
      { status: 503 }
    );
  }

  const response = NextResponse.json(
    { success: true, authenticated: true },
    { status: 200 }
  );
  response.cookies.set({
    ...getAdminCookieOptions(),
    value: token,
  });

  return response;
}
