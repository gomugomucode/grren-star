import { NextResponse } from "next/server";
import {
  getAdminCookieOptions,
  verifySameOriginRequest,
} from "@/lib/admin-auth";

export async function POST(request: Request) {
  if (!verifySameOriginRequest(request)) {
    return NextResponse.json(
      { success: false, message: "Invalid request origin." },
      { status: 403 }
    );
  }

  const response = NextResponse.json(
    { success: true, authenticated: false },
    { status: 200 }
  );
  response.cookies.set({
    ...getAdminCookieOptions(0),
    value: "",
  });

  return response;
}
