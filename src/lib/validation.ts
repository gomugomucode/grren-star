import { z } from "zod";

export function normalizeSingleLine(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

export function normalizeMultiline(value: string): string {
  return value
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function isValidInternationalPhone(value: string): boolean {
  if (!/^[+\d][\d\s().-]{5,23}\d$/.test(value)) {
    return false;
  }
  const digits = value.replace(/\D/g, "");
  return digits.length >= 7 && digits.length <= 15;
}

const singleLineField = (minLen: number, maxLen: number, minMsg: string, maxMsg: string) =>
  z
    .string()
    .transform(normalizeSingleLine)
    .pipe(z.string().min(minLen, { message: minMsg }).max(maxLen, { message: maxMsg }));

const emailField = z
  .string()
  .transform((v) => v.trim().toLowerCase())
  .pipe(
    z
      .string()
      .max(254, { message: "Email address is too long." })
      .email({ message: "Please enter a valid email address." })
  );

const phoneField = z
  .string()
  .transform(normalizeSingleLine)
  .pipe(
    z
      .string()
      .min(7, { message: "Phone number must be at least 7 digits." })
      .max(25, { message: "Phone number is too long." })
      .refine(isValidInternationalPhone, {
        message: "Please enter a valid phone number (e.g. +977 98XXXXXXXX).",
      })
  );

const messageField = z
  .string()
  .transform(normalizeMultiline)
  .pipe(
    z
      .string()
      .min(5, { message: "Message must be at least 5 characters." })
      .max(2000, { message: "Message must be 2000 characters or fewer." })
  );

const honeypotField = z.string().max(200).optional();
const turnstileTokenField = z.string().max(2048).optional();
const sourceField = z
  .string()
  .transform(normalizeSingleLine)
  .pipe(
    z
      .string()
      .min(2, { message: "Source identifier is too short." })
      .max(64, { message: "Source identifier must be 64 characters or fewer." })
  )
  .optional();

export const LeadSchema = z.object({
  name: singleLineField(
    2,
    100,
    "Name must be at least 2 characters.",
    "Name must be 100 characters or fewer."
  ),
  email: emailField,
  phone: phoneField,
  businessType: singleLineField(
    2,
    120,
    "Please specify your product or service interest.",
    "Product or service name must be 120 characters or fewer."
  ),
  message: messageField,
  source: sourceField,
  website: honeypotField,
  turnstileToken: turnstileTokenField,
});

export const RfqSchema = z.object({
  name: singleLineField(
    2,
    100,
    "Name must be at least 2 characters.",
    "Name must be 100 characters or fewer."
  ),
  company: singleLineField(
    2,
    120,
    "Company name must be at least 2 characters.",
    "Company name must be 120 characters or fewer."
  ),
  email: emailField,
  phone: phoneField,
  productInterest: singleLineField(
    2,
    120,
    "Please specify a product of interest.",
    "Product category must be 120 characters or fewer."
  ),
  quantity: z.coerce
    .number({ message: "Quantity must be a number." })
    .int({ message: "Quantity must be a whole number." })
    .min(1, { message: "Quantity must be at least 1." })
    .max(100_000, { message: "Quantity cannot exceed 100,000 units." }),
  message: messageField,
  source: sourceField,
  website: honeypotField,
  turnstileToken: turnstileTokenField,
});

export type ValidatedLeadInput = z.infer<typeof LeadSchema>;
export type ValidatedRfqInput = z.infer<typeof RfqSchema>;

export function isHoneypotTriggered(website?: string): boolean {
  return Boolean(website && website.trim().length > 0);
}

export async function parseJsonRequestBody(
  request: Request,
  maxBytes = 16 * 1024
): Promise<
  | { ok: true; data: Record<string, unknown> }
  | { ok: false; error: string; status: 400 | 413 }
> {
  const declaredLength = request.headers.get("content-length");
  if (declaredLength !== null) {
    const parsedLength = Number.parseInt(declaredLength, 10);
    if (Number.isFinite(parsedLength) && parsedLength > maxBytes) {
      return {
        ok: false,
        error: "Request payload exceeds maximum allowed size.",
        status: 413,
      };
    }
  }

  let rawText: string;
  try {
    rawText = await request.text();
  } catch {
    return { ok: false, error: "Unable to read request body.", status: 400 };
  }

  if (Buffer.byteLength(rawText, "utf8") > maxBytes) {
    return {
      ok: false,
      error: "Request payload exceeds maximum allowed size.",
      status: 413,
    };
  }

  let raw: unknown;
  try {
    raw = JSON.parse(rawText);
  } catch {
    return { ok: false, error: "Malformed JSON request body.", status: 400 };
  }

  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {
      ok: false,
      error: "Request body must be a JSON object.",
      status: 400,
    };
  }

  return { ok: true, data: raw as Record<string, unknown> };
}
