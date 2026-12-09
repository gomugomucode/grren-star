import { readFile } from "node:fs/promises";
import { NextResponse } from "next/server";
import { consumeRateLimit, getClientIp, hashIp } from "@/lib/rate-limit";
import {
  resolvePrivateAssetPath,
  verifySignedAssetParams,
} from "@/lib/signed-assets";

const ASSET_RATE_LIMIT = 60;
const ASSET_RATE_WINDOW_SEC = 60;

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string[] }> }
) {
  const ipHash = hashIp(getClientIp(request));
  const rate = await consumeRateLimit({
    namespace: "assets:read",
    key: ipHash,
    limit: ASSET_RATE_LIMIT,
    windowSec: ASSET_RATE_WINDOW_SEC,
  });

  if (!rate.allowed) {
    console.warn(
      `[Security][assets] Rate limit exceeded (ipHash=${ipHash.slice(0, 12)})`
    );
    return NextResponse.json(
      { error: "Too many asset requests. Please wait a minute." },
      {
        status: 429,
        headers: {
          "Retry-After": String(rate.retryAfterSec),
          "X-Robots-Tag": "noindex, nofollow, noarchive",
        },
      }
    );
  }

  const { slug } = await context.params;
  const resolved = resolvePrivateAssetPath(slug);
  if (!resolved.ok) {
    return NextResponse.json(
      { error: "Invalid asset path." },
      { status: 400, headers: { "X-Robots-Tag": "noindex, nofollow, noarchive" } }
    );
  }

  const url = new URL(request.url);
  const check = verifySignedAssetParams({
    normalizedPath: resolved.normalized,
    expParam: url.searchParams.get("exp"),
    sigParam: url.searchParams.get("sig"),
  });

  if (!check.valid) {
    if (check.reason === "unconfigured") {
      return NextResponse.json(
        { error: "Asset signing is not configured." },
        { status: 503, headers: { "X-Robots-Tag": "noindex, nofollow, noarchive" } }
      );
    }

    console.warn(
      `[Security][assets] Rejected ${check.reason} access (asset=${resolved.normalized}, ipHash=${ipHash.slice(0, 12)})`
    );
    return NextResponse.json(
      {
        error:
          check.reason === "expired"
            ? "Signed asset link has expired."
            : "Unauthorized asset access.",
      },
      { status: 403, headers: { "X-Robots-Tag": "noindex, nofollow, noarchive" } }
    );
  }

  try {
    const fileBuffer = await readFile(resolved.absolutePath);
    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        "Content-Type": resolved.contentType,
        "Content-Disposition": `inline; filename="${resolved.fileName}"`,
        "Cache-Control": "private, max-age=60, no-transform",
        "X-Content-Type-Options": "nosniff",
        "X-Robots-Tag": "noindex, nofollow, noarchive",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Asset not found." },
      { status: 404, headers: { "X-Robots-Tag": "noindex, nofollow, noarchive" } }
    );
  }
}
