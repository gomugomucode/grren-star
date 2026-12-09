import {
  ADMIN_SESSION_COOKIE,
  adminJsonResponse,
  getAdminCookieOptions,
  revokeAdminSession,
  verifyAdminSessionToken,
  verifySameOriginRequest,
} from "@/lib/admin-auth";

function extractCookieValue(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  for (const pair of cookieHeader.split(";")) {
    const eqIndex = pair.indexOf("=");
    if (eqIndex <= 0) continue;
    if (pair.slice(0, eqIndex).trim() === name) {
      try {
        return decodeURIComponent(pair.slice(eqIndex + 1).trim());
      } catch {
        return null;
      }
    }
  }
  return null;
}

export async function POST(request: Request) {
  if (!verifySameOriginRequest(request)) {
    return adminJsonResponse(
      { success: false, message: "Invalid request origin." },
      { status: 403 }
    );
  }

  const token = extractCookieValue(request.headers.get("cookie"), ADMIN_SESSION_COOKIE);
  const session = verifyAdminSessionToken(token);

  let revocationError: string | null = null;
  if (session) {
    try {
      await revokeAdminSession(session);
    } catch (error) {
      revocationError =
        error instanceof Error ? error.message : "Failed to revoke session server-side.";
    }
  }

  const response = revocationError
    ? adminJsonResponse(
        {
          success: false,
          authenticated: false,
          message: "Cleared browser session, but server-side revocation failed.",
        },
        { status: 503 }
      )
    : adminJsonResponse(
        { success: true, authenticated: false },
        { status: 200 }
      );

  response.cookies.set({
    ...getAdminCookieOptions(0, request),
    value: "",
  });

  return response;
}
