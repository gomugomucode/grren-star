import { NextResponse } from "next/server";
import type { z } from "zod";
import { isSmtpConfigured, type EmailDeliveryResult } from "@/lib/mail";
import { isDatabaseConfigured } from "@/lib/prisma";
import {
  claimSubmissionFingerprint,
  consumeRateLimit,
  getClientIp,
  hashIp,
  hashPayloadFingerprint,
  releaseSubmissionFingerprint,
} from "@/lib/rate-limit";
import {
  getTurnstileFailureMessage,
  isTurnstileConfigErrorReason,
  verifyTurnstileToken,
} from "@/lib/turnstile";
import { isHoneypotTriggered, parseJsonRequestBody } from "@/lib/validation";

const SUBMISSION_BURST_LIMIT = 5;
const SUBMISSION_BURST_WINDOW_SEC = 60;
const SUBMISSION_HOURLY_LIMIT = 20;
const SUBMISSION_HOURLY_WINDOW_SEC = 3600;
const DEDUPE_WINDOW_SEC = 60;

export type DatabaseStatus = "saved" | "failed" | "unconfigured";
export type EmailStatus = "sent" | "failed" | "unconfigured";

export async function handlePublicSubmission<
  TSchema extends z.ZodTypeAny,
  TRecord extends { id: string }
>({
  request,
  namespace,
  schema,
  recordKey,
  getFingerprintParts,
  persistRecord,
  updateDeliveryStatus,
  sendEmail,
}: {
  request: Request;
  namespace: "leads" | "rfq";
  schema: TSchema;
  recordKey: "lead" | "rfq";
  getFingerprintParts: (data: z.infer<TSchema>) => string[];
  persistRecord: (data: z.infer<TSchema>) => Promise<TRecord>;
  updateDeliveryStatus?: (
    id: string,
    delivery: {
      emailDelivered: boolean;
      emailStatus: EmailStatus;
      emailError: string | null;
    }
  ) => Promise<void>;
  sendEmail: (data: z.infer<TSchema>) => Promise<EmailDeliveryResult>;
}) {
  const clientIp = getClientIp(request);
  const ipHash = hashIp(clientIp);

  const burst = await consumeRateLimit({
    namespace: `${namespace}:burst`,
    key: ipHash,
    limit: SUBMISSION_BURST_LIMIT,
    windowSec: SUBMISSION_BURST_WINDOW_SEC,
  });

  if (!burst.allowed) {
    return NextResponse.json(
      {
        success: false,
        message: "Too many submissions in a short time. Please wait a minute before trying again.",
        rateLimitBackend: burst.backend,
      },
      {
        status: 429,
        headers: { "Retry-After": String(burst.retryAfterSec) },
      }
    );
  }

  const hourly = await consumeRateLimit({
    namespace: `${namespace}:hourly`,
    key: ipHash,
    limit: SUBMISSION_HOURLY_LIMIT,
    windowSec: SUBMISSION_HOURLY_WINDOW_SEC,
  });

  if (!hourly.allowed) {
    return NextResponse.json(
      {
        success: false,
        message: "Hourly submission limit reached. Please call or WhatsApp us directly for urgent enquiries.",
        rateLimitBackend: hourly.backend,
      },
      {
        status: 429,
        headers: { "Retry-After": String(hourly.retryAfterSec) },
      }
    );
  }

  const parsedJson = await parseJsonRequestBody(request, 16 * 1024);
  if (!parsedJson.ok) {
    if (parsedJson.status === 413) {
      console.warn(
        `[Security][${namespace}] Rejected oversized payload (ipHash=${ipHash.slice(0, 12)})`
      );
    }
    return NextResponse.json(
      { success: false, message: parsedJson.error },
      { status: parsedJson.status }
    );
  }

  const validation = schema.safeParse(parsedJson.data);
  if (!validation.success) {
    return NextResponse.json(
      {
        success: false,
        message: "Please check the highlighted fields and try again.",
        errors: validation.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const validated = validation.data as z.infer<TSchema> & {
    website?: string;
    turnstileToken?: string;
  };

  if (isHoneypotTriggered(validated.website)) {
    console.warn(`[${namespace}] Rejected submission triggered honeypot field.`);
    return NextResponse.json(
      { success: false, message: "Unable to process submission." },
      { status: 400 }
    );
  }

  const turnstile = await verifyTurnstileToken({
    token: validated.turnstileToken,
    remoteIp: clientIp,
  });
  if (!turnstile.ok) {
    const isConfigError = isTurnstileConfigErrorReason(turnstile.reason);
    console.warn(
      `[Security][${namespace}] Rejected failed Turnstile challenge (reason=${turnstile.reason ?? "unknown"}, ipHash=${ipHash.slice(0, 12)})`
    );
    return NextResponse.json(
      {
        success: false,
        message: getTurnstileFailureMessage(turnstile.reason),
        resetTurnstile: true,
      },
      { status: isConfigError ? 503 : 403 }
    );
  }

  const dbConfigured = isDatabaseConfigured();
  const smtpConfigured = isSmtpConfigured();

  if (!dbConfigured && !smtpConfigured) {
    console.error(
      `[/api/${namespace}] Neither DATABASE_URL nor SMTP is configured; submission rejected.`
    );
    return NextResponse.json(
      {
        success: false,
        message:
          "Submission delivery is temporarily unavailable because storage and email notifications are not configured. Please call or WhatsApp us directly.",
        databaseStatus: "unconfigured" satisfies DatabaseStatus,
        emailStatus: "unconfigured" satisfies EmailStatus,
      },
      { status: 503 }
    );
  }

  const fingerprint = hashPayloadFingerprint([
    namespace,
    ...getFingerprintParts(validated),
  ]);
  const dedupe = await claimSubmissionFingerprint({
    namespace,
    fingerprint,
    ttlSec: DEDUPE_WINDOW_SEC,
  });

  if (dedupe.isDuplicate) {
    return NextResponse.json(
      {
        success: false,
        message:
          "Duplicate submission detected. We already received this request moments ago.",
      },
      { status: 409 }
    );
  }

  let databaseStatus: DatabaseStatus = dbConfigured ? "failed" : "unconfigured";
  let savedRecord: TRecord | null = null;

  if (dbConfigured) {
    try {
      savedRecord = await persistRecord(validated);
      databaseStatus = "saved";
    } catch (dbError) {
      const errorMsg = dbError instanceof Error ? dbError.message : "Unknown database error";
      console.error(`[/api/${namespace}] Database persistence failed: ${errorMsg}`);
      databaseStatus = "failed";
    }
  }

  const emailResult = await sendEmail(validated);
  const emailStatus: EmailStatus = emailResult.success
    ? "sent"
    : emailResult.method;
  const emailError = emailResult.success ? null : (emailResult.error ?? null);

  if (databaseStatus === "saved" && savedRecord && updateDeliveryStatus) {
    try {
      await updateDeliveryStatus(savedRecord.id, {
        emailDelivered: emailResult.success,
        emailStatus,
        emailError: emailError ? emailError.slice(0, 500) : null,
      });
    } catch (updateErr) {
      const msg = updateErr instanceof Error ? updateErr.message : "Unknown error";
      console.error(
        `[/api/${namespace}] Failed to update email delivery metadata on saved record: ${msg}`
      );
    }
  }

  if (databaseStatus !== "saved" && emailStatus !== "sent") {
    await releaseSubmissionFingerprint(namespace, fingerprint);
    console.error(
      `[/api/${namespace}] All configured delivery channels failed (db=${databaseStatus}, email=${emailStatus}).`
    );
    return NextResponse.json(
      {
        success: false,
        message:
          "We could not save or email your request right now. Please call or WhatsApp us directly so nothing is missed.",
        databaseStatus,
        emailStatus,
      },
      { status: 503 }
    );
  }

  if (databaseStatus === "saved" && savedRecord) {
    const message =
      emailStatus === "sent"
        ? "Request submitted successfully."
        : "Request saved to our system. Email notification could not be sent immediately, so our team will review it in the portal.";

    return NextResponse.json(
      {
        success: true,
        persisted: true,
        message,
        [recordKey]: savedRecord,
        databaseStatus,
        emailStatus,
      },
      { status: 201 }
    );
  }

  // Email delivered, but database was either unconfigured or failed — do NOT fabricate a DB record.
  return NextResponse.json(
    {
      success: true,
      persisted: false,
      message:
        "Your request was emailed to our team, though database storage is currently unavailable.",
      databaseStatus,
      emailStatus,
    },
    { status: 200 }
  );
}
