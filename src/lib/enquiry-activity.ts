export type EnquiryEntityTypeValue = "LEAD" | "RFQ";

export type EnquiryActivityTypeValue =
  | "CREATED"
  | "STATUS_CHANGED"
  | "FOLLOW_UP_CHANGED"
  | "NOTE_ADDED"
  | "ASSIGNMENT_CHANGED";

export type ActivityDetails = Record<string, string | number | boolean | null>;

export type SerializedActivity = {
  id: string;
  entityType: EnquiryEntityTypeValue;
  leadId: string | null;
  rfqId: string | null;
  type: EnquiryActivityTypeValue;
  actor: string;
  details: Record<string, unknown> | null;
  createdAt: string;
};

export class RecordNotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RecordNotFoundError";
  }
}

export function serializeActivity(row: {
  id: string;
  entityType: EnquiryEntityTypeValue;
  leadId: string | null;
  rfqId: string | null;
  type: EnquiryActivityTypeValue;
  actor: string;
  details: unknown;
  createdAt: Date;
}): SerializedActivity {
  const details =
    row.details && typeof row.details === "object" && !Array.isArray(row.details)
      ? (row.details as Record<string, unknown>)
      : null;

  return {
    id: row.id,
    entityType: row.entityType,
    leadId: row.leadId,
    rfqId: row.rfqId,
    type: row.type,
    actor: row.actor,
    details,
    createdAt: row.createdAt.toISOString(),
  };
}

export type ActivityCreateInput = {
  entityType: EnquiryEntityTypeValue;
  leadId?: string;
  rfqId?: string;
  type: EnquiryActivityTypeValue;
  actor: string;
  details: ActivityDetails;
};

export function buildCreationActivity({
  entityType,
  recordId,
  source,
  actor = "public_submission",
}: {
  entityType: EnquiryEntityTypeValue;
  recordId: string;
  source: string;
  actor?: string;
}): ActivityCreateInput {
  return {
    entityType,
    ...(entityType === "LEAD" ? { leadId: recordId } : { rfqId: recordId }),
    type: "CREATED",
    actor,
    details: { source },
  };
}

export function buildEnquiryUpdateActivities({
  entityType,
  recordId,
  existing,
  next,
  actor,
  sessionJti,
}: {
  entityType: EnquiryEntityTypeValue;
  recordId: string;
  existing: {
    status: string;
    followUpAt: Date | null;
    internalNotes: string | null;
    assignedTo: string | null;
  };
  next: {
    status?: string;
    followUpAt?: Date | null;
    internalNotes?: string | null;
    assignedTo?: string | null;
  };
  actor: string;
  sessionJti?: string;
}): ActivityCreateInput[] {
  const relation = entityType === "LEAD" ? { leadId: recordId } : { rfqId: recordId };
  const sessionPrefix = sessionJti ? sessionJti.slice(0, 8) : null;
  const baseDetails: ActivityDetails = sessionPrefix ? { sessionPrefix } : {};
  const activities: ActivityCreateInput[] = [];

  if (next.status !== undefined && next.status !== existing.status) {
    activities.push({
      entityType,
      ...relation,
      type: "STATUS_CHANGED",
      actor,
      details: {
        ...baseDetails,
        previousStatus: existing.status,
        newStatus: next.status,
      },
    });
  }

  if (next.followUpAt !== undefined) {
    const prevMs = existing.followUpAt ? existing.followUpAt.getTime() : null;
    const nextMs = next.followUpAt ? next.followUpAt.getTime() : null;
    if (prevMs !== nextMs) {
      activities.push({
        entityType,
        ...relation,
        type: "FOLLOW_UP_CHANGED",
        actor,
        details: {
          ...baseDetails,
          previousFollowUpAt: existing.followUpAt ? existing.followUpAt.toISOString() : null,
          newFollowUpAt: next.followUpAt ? next.followUpAt.toISOString() : null,
        },
      });
    }
  }

  if (next.assignedTo !== undefined && next.assignedTo !== existing.assignedTo) {
    activities.push({
      entityType,
      ...relation,
      type: "ASSIGNMENT_CHANGED",
      actor,
      details: {
        ...baseDetails,
        previousAssignedTo: existing.assignedTo ?? null,
        newAssignedTo: next.assignedTo ?? null,
      },
    });
  }

  if (next.internalNotes !== undefined && next.internalNotes !== existing.internalNotes) {
    activities.push({
      entityType,
      ...relation,
      type: "NOTE_ADDED",
      actor,
      details: {
        ...baseDetails,
        action: next.internalNotes
          ? existing.internalNotes
            ? "updated"
            : "added"
          : "cleared",
        note: next.internalNotes ?? null,
      },
    });
  }

  return activities;
}
