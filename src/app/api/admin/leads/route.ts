import { adminJsonResponse, requireAdminRequest } from "@/lib/admin-auth";
import { queryLeads } from "@/lib/admin-records";
import {
  LEAD_STATUSES,
  parseAdminListParams,
  type LeadStatusValue,
} from "@/lib/admin-validation";

export async function GET(request: Request) {
  const auth = await requireAdminRequest(request);
  if (!auth.authorized) {
    return auth.response;
  }

  const url = new URL(request.url);
  const parsed = parseAdminListParams(url.searchParams);
  if (!parsed.success) {
    return adminJsonResponse(
      { success: false, message: "Invalid filter parameters." },
      { status: 400 }
    );
  }

  const { q, status, emailStatus, page, pageSize } = parsed.data;
  let validStatus: LeadStatusValue | undefined;
  if (status && status !== "ALL") {
    if (!(LEAD_STATUSES as readonly string[]).includes(status)) {
      return adminJsonResponse(
        { success: false, message: "Invalid lead status filter." },
        { status: 400 }
      );
    }
    validStatus = status as LeadStatusValue;
  }

  try {
    const result = await queryLeads({
      q,
      status: validStatus,
      emailStatus,
      page,
      pageSize,
    });

    if (!result) {
      return adminJsonResponse(
        { success: false, message: "Database is not configured." },
        { status: 503 }
      );
    }

    return adminJsonResponse({ success: true, ...result }, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Database query failed";
    console.error(`[/api/admin/leads] Query failed: ${message}`);
    return adminJsonResponse(
      { success: false, message: "Unable to load leads from database." },
      { status: 503 }
    );
  }
}
