import { z } from "zod";
import { normalizeMultiline, normalizeSingleLine } from "@/lib/validation";

export const LEAD_STATUSES = [
  "NEW",
  "CONTACTED",
  "QUALIFIED",
  "CONVERTED",
  "LOST",
] as const;

export const RFQ_STATUSES = [
  "NEW",
  "REVIEWING",
  "QUOTED",
  "APPROVED",
  "REJECTED",
  "COMPLETED",
] as const;

export type LeadStatusValue = (typeof LEAD_STATUSES)[number];
export type RfqStatusValue = (typeof RFQ_STATUSES)[number];

export const EMAIL_STATUS_FILTERS = [
  "all",
  "sent",
  "failed",
  "unconfigured",
  "pending",
] as const;

export const AdminLoginSchema = z.object({
  password: z
    .string()
    .min(1, { message: "Password is required." })
    .max(256, { message: "Password is too long." }),
});

export function parseAdminListParams(searchParams: URLSearchParams) {
  const schema = z.object({
    q: z
      .string()
      .transform(normalizeSingleLine)
      .pipe(z.string().max(100))
      .optional(),
    status: z.string().trim().max(32).optional(),
    emailStatus: z.enum(EMAIL_STATUS_FILTERS).optional(),
    page: z.coerce.number().int().min(1).max(1000).default(1),
    pageSize: z.coerce.number().int().min(5).max(50).default(15),
  });

  return schema.safeParse({
    q: searchParams.get("q") ?? undefined,
    status: searchParams.get("status") ?? undefined,
    emailStatus: searchParams.get("emailStatus") ?? undefined,
    page: searchParams.get("page") ?? undefined,
    pageSize: searchParams.get("pageSize") ?? undefined,
  });
}

const optionalNullableString = (maxLen: number, multiline = false) =>
  z
    .string()
    .nullable()
    .optional()
    .transform((val) => {
      if (val === undefined) return undefined;
      if (val === null) return null;
      const cleaned = multiline ? normalizeMultiline(val) : normalizeSingleLine(val);
      return cleaned.length > 0 ? cleaned : null;
    })
    .refine((val) => val === undefined || val === null || val.length <= maxLen, {
      message: `Must be ${maxLen} characters or fewer.`,
    });

const optionalFollowUpDate = z
  .string()
  .nullable()
  .optional()
  .transform((val, ctx) => {
    if (val === undefined) return undefined;
    if (val === null) return null;
    const trimmed = val.trim();
    if (!trimmed) return null;
    const parsed = new Date(trimmed);
    if (Number.isNaN(parsed.getTime())) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Follow-up date is invalid.",
      });
      return z.NEVER;
    }
    return parsed;
  });

export const AdminLeadUpdateSchema = z
  .object({
    status: z.enum(LEAD_STATUSES).optional(),
    assignedTo: optionalNullableString(100),
    internalNotes: optionalNullableString(4000, true),
    followUpAt: optionalFollowUpDate,
  })
  .refine(
    (data) =>
      data.status !== undefined ||
      data.assignedTo !== undefined ||
      data.internalNotes !== undefined ||
      data.followUpAt !== undefined,
    { message: "At least one updatable field is required." }
  );

export const AdminRfqUpdateSchema = z
  .object({
    status: z.enum(RFQ_STATUSES).optional(),
    assignedTo: optionalNullableString(100),
    internalNotes: optionalNullableString(4000, true),
    followUpAt: optionalFollowUpDate,
  })
  .refine(
    (data) =>
      data.status !== undefined ||
      data.assignedTo !== undefined ||
      data.internalNotes !== undefined ||
      data.followUpAt !== undefined,
    { message: "At least one updatable field is required." }
  );

export function isValidRecordId(id: string): boolean {
  return typeof id === "string" && /^[a-zA-Z0-9_-]{4,64}$/.test(id);
}
