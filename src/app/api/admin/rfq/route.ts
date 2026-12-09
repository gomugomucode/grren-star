import { NextResponse } from "next/server";
import { requireAdminRequest } from "@/lib/admin-auth";
import { queryRfqs } from "@/lib/admin-records";
import {
  parseAdminListParams,
  RFQ_STATUSES,
  type RfqStatusValue,
} from "@/lib/admin-validation";

export async function GET(request: Request) {
  const auth = requireAdminRequest(request);
  if (!auth.authorized) {
    return auth.response;
  }

  const url = new URL(request.url);
  const parsed = parseAdminListParams(url.searchParams);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, message: "Invalid filter parameters." },
      { status: 400 }
    );
  }

  const { q, status, emailStatus, page, pageSize } = parsed.data;
  let validStatus: RfqStatusValue | undefined;
  if (status && status !== "ALL") {
    if (!(RFQ_STATUSES as readonly string[]).includes(status)) {
      return NextResponse.json(
        { success: false, message: "Invalid RFQ status filter." },
        { status: 400 }
      );
    }
    validStatus = status as RfqStatusValue;
  }

  try {
    const result = await queryRfqs({
      q,
      status: validStatus,
      emailStatus,
      page,
      pageSize,
    });

    if (!result) {
      return NextResponse.json(
        { success: false, message: "Database is not configured." },
        { status: 503 }
      );
    }

    return NextResponse.json({ success: true, ...result }, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Database query failed";
    console.error(`[/api/admin/rfq] Query failed: ${message}`);
    return NextResponse.json(
      { success: false, message: "Unable to load RFQs from database." },
      { status: 503 }
    );
  }
}
