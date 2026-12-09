import { getPrismaClient } from "@/lib/prisma";
import type { LeadStatusValue, RfqStatusValue } from "@/lib/admin-validation";
import {
  buildEnquiryUpdateActivities,
  RecordNotFoundError,
  serializeActivity,
  type EnquiryEntityTypeValue,
  type SerializedActivity,
} from "@/lib/enquiry-activity";

export type ActivityRow = {
  id: string;
  entityType: EnquiryEntityTypeValue;
  leadId: string | null;
  rfqId: string | null;
  type: "CREATED" | "STATUS_CHANGED" | "FOLLOW_UP_CHANGED" | "NOTE_ADDED" | "ASSIGNMENT_CHANGED";
  actor: string;
  details: unknown;
  createdAt: Date;
};

export type SerializedLead = {
  id: string;
  name: string;
  email: string;
  phone: string;
  businessType: string;
  message: string;
  status: LeadStatusValue;
  source: string;
  followUpAt: string | null;
  internalNotes: string | null;
  assignedTo: string | null;
  emailDelivered: boolean;
  emailStatus: string;
  emailError: string | null;
  createdAt: string;
  updatedAt: string;
  activities: SerializedActivity[];
};

export type SerializedRfq = {
  id: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  productInterest: string;
  quantity: number;
  message: string;
  status: RfqStatusValue;
  source: string;
  followUpAt: string | null;
  internalNotes: string | null;
  assignedTo: string | null;
  emailDelivered: boolean;
  emailStatus: string;
  emailError: string | null;
  createdAt: string;
  updatedAt: string;
  activities: SerializedActivity[];
};

export type PaginatedResult<T> = {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

export function serializeLead(row: {
  id: string;
  name: string;
  email: string;
  phone: string;
  businessType: string;
  message: string;
  status: LeadStatusValue;
  source: string;
  followUpAt: Date | null;
  internalNotes: string | null;
  assignedTo: string | null;
  emailDelivered: boolean;
  emailStatus: string;
  emailError: string | null;
  createdAt: Date;
  updatedAt: Date;
  activities?: ActivityRow[];
}): SerializedLead {
  return {
    ...row,
    followUpAt: row.followUpAt ? row.followUpAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    activities: (row.activities ?? []).map(serializeActivity),
  };
}

export function serializeRfq(row: {
  id: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  productInterest: string;
  quantity: number;
  message: string;
  status: RfqStatusValue;
  source: string;
  followUpAt: Date | null;
  internalNotes: string | null;
  assignedTo: string | null;
  emailDelivered: boolean;
  emailStatus: string;
  emailError: string | null;
  createdAt: Date;
  updatedAt: Date;
  activities?: ActivityRow[];
}): SerializedRfq {
  return {
    ...row,
    followUpAt: row.followUpAt ? row.followUpAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    activities: (row.activities ?? []).map(serializeActivity),
  };
}

const ACTIVITY_INCLUDE = {
  activities: {
    orderBy: { createdAt: "desc" as const },
    take: 25,
  },
};

export async function queryLeads({
  q,
  status,
  emailStatus,
  page = 1,
  pageSize = 15,
}: {
  q?: string;
  status?: LeadStatusValue;
  emailStatus?: string;
  page?: number;
  pageSize?: number;
}): Promise<PaginatedResult<SerializedLead> | null> {
  const prisma = getPrismaClient();
  if (!prisma) return null;

  const where = {
    ...(status ? { status } : {}),
    ...(emailStatus && emailStatus !== "all" ? { emailStatus } : {}),
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" as const } },
            { email: { contains: q, mode: "insensitive" as const } },
            { phone: { contains: q, mode: "insensitive" as const } },
            { businessType: { contains: q, mode: "insensitive" as const } },
            { message: { contains: q, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };

  const skip = (page - 1) * pageSize;
  const [rows, total] = await Promise.all([
    prisma.lead.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take: pageSize,
      include: ACTIVITY_INCLUDE,
    }),
    prisma.lead.count({ where }),
  ]);

  return {
    items: rows.map(serializeLead),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function queryRfqs({
  q,
  status,
  emailStatus,
  page = 1,
  pageSize = 15,
}: {
  q?: string;
  status?: RfqStatusValue;
  emailStatus?: string;
  page?: number;
  pageSize?: number;
}): Promise<PaginatedResult<SerializedRfq> | null> {
  const prisma = getPrismaClient();
  if (!prisma) return null;

  const where = {
    ...(status ? { status } : {}),
    ...(emailStatus && emailStatus !== "all" ? { emailStatus } : {}),
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" as const } },
            { company: { contains: q, mode: "insensitive" as const } },
            { email: { contains: q, mode: "insensitive" as const } },
            { phone: { contains: q, mode: "insensitive" as const } },
            { productInterest: { contains: q, mode: "insensitive" as const } },
            { message: { contains: q, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };

  const skip = (page - 1) * pageSize;
  const [rows, total] = await Promise.all([
    prisma.rfqRequest.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take: pageSize,
      include: ACTIVITY_INCLUDE,
    }),
    prisma.rfqRequest.count({ where }),
  ]);

  return {
    items: rows.map(serializeRfq),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

type UpdateFields<TStatus extends string> = {
  status?: TStatus;
  followUpAt?: Date | null;
  internalNotes?: string | null;
  assignedTo?: string | null;
};

type ExistingAuditSnapshot = {
  status: string;
  followUpAt: Date | null;
  internalNotes: string | null;
  assignedTo: string | null;
};

export async function updateLeadWithActivity({
  id,
  data,
  actor,
  sessionJti,
}: {
  id: string;
  data: UpdateFields<LeadStatusValue>;
  actor: string;
  sessionJti: string;
}): Promise<SerializedLead | null> {
  const prisma = getPrismaClient();
  if (!prisma) return null;

  const updated = await prisma.$transaction(async (tx) => {
    const existing: ExistingAuditSnapshot | null = await tx.lead.findUnique({
      where: { id },
      select: {
        status: true,
        followUpAt: true,
        internalNotes: true,
        assignedTo: true,
      },
    });
    if (!existing) {
      throw new RecordNotFoundError("Lead not found.");
    }

    const activitiesToCreate = buildEnquiryUpdateActivities({
      entityType: "LEAD",
      recordId: id,
      existing,
      next: data,
      actor,
      sessionJti,
    });

    await tx.lead.update({
      where: { id },
      data,
    });

    if (activitiesToCreate.length > 0) {
      await tx.enquiryActivity.createMany({
        data: activitiesToCreate,
      });
    }

    return tx.lead.findUniqueOrThrow({
      where: { id },
      include: ACTIVITY_INCLUDE,
    });
  });

  return serializeLead(updated);
}

export async function updateRfqWithActivity({
  id,
  data,
  actor,
  sessionJti,
}: {
  id: string;
  data: UpdateFields<RfqStatusValue>;
  actor: string;
  sessionJti: string;
}): Promise<SerializedRfq | null> {
  const prisma = getPrismaClient();
  if (!prisma) return null;

  const updated = await prisma.$transaction(async (tx) => {
    const existing: ExistingAuditSnapshot | null = await tx.rfqRequest.findUnique({
      where: { id },
      select: {
        status: true,
        followUpAt: true,
        internalNotes: true,
        assignedTo: true,
      },
    });
    if (!existing) {
      throw new RecordNotFoundError("RFQ not found.");
    }

    const activitiesToCreate = buildEnquiryUpdateActivities({
      entityType: "RFQ",
      recordId: id,
      existing,
      next: data,
      actor,
      sessionJti,
    });

    await tx.rfqRequest.update({
      where: { id },
      data,
    });

    if (activitiesToCreate.length > 0) {
      await tx.enquiryActivity.createMany({
        data: activitiesToCreate,
      });
    }

    return tx.rfqRequest.findUniqueOrThrow({
      where: { id },
      include: ACTIVITY_INCLUDE,
    });
  });

  return serializeRfq(updated);
}
