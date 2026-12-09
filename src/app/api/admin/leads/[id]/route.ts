import { NextResponse } from "next/server";
import {
  requireAdminRequest,
  verifySameOriginRequest,
} from "@/lib/admin-auth";
import { serializeLead } from "@/lib/admin-records";
import { AdminLeadUpdateSchema, isValidRecordId } from "@/lib/admin-validation";
import { getPrismaClient } from "@/lib/prisma";
import { parseJsonRequestBody } from "@/lib/validation";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!verifySameOriginRequest(request)) {
    return NextResponse.json(
      { success: false, message: "Invalid request origin." },
      { status: 403 }
    );
  }

  const auth = requireAdminRequest(request);
  if (!auth.authorized) {
    return auth.response;
  }

  const { id } = await context.params;
  if (!isValidRecordId(id)) {
    return NextResponse.json(
      { success: false, message: "Invalid lead ID." },
      { status: 400 }
    );
  }

  const parsedJson = await parseJsonRequestBody(request);
  if (!parsedJson.ok) {
    return NextResponse.json(
      { success: false, message: parsedJson.error },
      { status: 400 }
    );
  }

  const validation = AdminLeadUpdateSchema.safeParse(parsedJson.data);
  if (!validation.success) {
    return NextResponse.json(
      {
        success: false,
        message: "Invalid lead update payload.",
        errors: validation.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const prisma = getPrismaClient();
  if (!prisma) {
    return NextResponse.json(
      { success: false, message: "Database is not configured." },
      { status: 503 }
    );
  }

  try {
    const updated = await prisma.lead.update({
      where: { id },
      data: validation.data,
    });

    return NextResponse.json(
      { success: true, item: serializeLead(updated) },
      { status: 200 }
    );
  } catch (error) {
    const code = (error as { code?: string } | null)?.code;
    if (code === "P2025") {
      return NextResponse.json(
        { success: false, message: "Lead not found." },
        { status: 404 }
      );
    }

    const message = error instanceof Error ? error.message : "Database update failed";
    console.error(`[/api/admin/leads/${id}] Update failed: ${message}`);
    return NextResponse.json(
      { success: false, message: "Unable to update lead." },
      { status: 503 }
    );
  }
}
