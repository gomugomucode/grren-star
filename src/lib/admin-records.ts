import { getPrismaClient } from "@/lib/prisma";
import type { LeadStatusValue, RfqStatusValue } from "@/lib/admin-validation";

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
}): SerializedLead {
  return {
    ...row,
    followUpAt: row.followUpAt ? row.followUpAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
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
}): SerializedRfq {
  return {
    ...row,
    followUpAt: row.followUpAt ? row.followUpAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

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
