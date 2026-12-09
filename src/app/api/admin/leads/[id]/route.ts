import {
  adminJsonResponse,
  hasJsonContentType,
  requireAdminRequest,
  verifySameOriginRequest,
} from "@/lib/admin-auth";
import { updateLeadWithActivity } from "@/lib/admin-records";
import { AdminLeadUpdateSchema, isValidRecordId } from "@/lib/admin-validation";
import { RecordNotFoundError } from "@/lib/enquiry-activity";
import { isDatabaseConfigured } from "@/lib/prisma";
import { parseJsonRequestBody } from "@/lib/validation";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!verifySameOriginRequest(request)) {
    return adminJsonResponse(
      { success: false, message: "Invalid request origin." },
      { status: 403 }
    );
  }

  if (!hasJsonContentType(request)) {
    return adminJsonResponse(
      { success: false, message: "Content-Type must be application/json." },
      { status: 400 }
    );
  }

  const auth = await requireAdminRequest(request);
  if (!auth.authorized) {
    return auth.response;
  }

  const { id } = await context.params;
  if (!isValidRecordId(id)) {
    return adminJsonResponse(
      { success: false, message: "Invalid lead ID." },
      { status: 400 }
    );
  }

  const parsedJson = await parseJsonRequestBody(request, 16 * 1024);
  if (!parsedJson.ok) {
    return adminJsonResponse(
      { success: false, message: parsedJson.error },
      { status: parsedJson.status }
    );
  }

  const validation = AdminLeadUpdateSchema.safeParse(parsedJson.data);
  if (!validation.success) {
    return adminJsonResponse(
      {
        success: false,
        message: "Invalid lead update payload.",
        errors: validation.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  if (!isDatabaseConfigured()) {
    return adminJsonResponse(
      { success: false, message: "Database is not configured." },
      { status: 503 }
    );
  }

  try {
    const updated = await updateLeadWithActivity({
      id,
      data: validation.data,
      actor: auth.session.sub,
      sessionJti: auth.session.jti,
    });

    if (!updated) {
      return adminJsonResponse(
        { success: false, message: "Database is not configured." },
        { status: 503 }
      );
    }

    return adminJsonResponse({ success: true, item: updated }, { status: 200 });
  } catch (error) {
    const code = (error as { code?: string } | null)?.code;
    if (error instanceof RecordNotFoundError || code === "P2025") {
      return adminJsonResponse(
        { success: false, message: "Lead not found." },
        { status: 404 }
      );
    }

    const message = error instanceof Error ? error.message : "Database update failed";
    console.error(`[/api/admin/leads/${id}] Update failed: ${message}`);
    return adminJsonResponse(
      { success: false, message: "Unable to update lead." },
      { status: 503 }
    );
  }
}
