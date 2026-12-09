import { createHash } from "node:crypto";
import nodemailer from "nodemailer";
import type { Transporter } from "nodemailer";
import { siteConfig } from "./site-config";

export const SMTP_CONNECTION_TIMEOUT_MS = 5000;
export const SMTP_GREETING_TIMEOUT_MS = 5000;
export const SMTP_SOCKET_TIMEOUT_MS = 10_000;
const SMTP_RETRY_DELAY_MS = 250;

let cachedTransporter: { keyHash: string; transporter: Transporter } | null = null;

export interface SendRfqNotificationParams {
  name: string;
  company: string;
  email: string;
  phone: string;
  productInterest: string;
  quantity: number;
  message: string;
}

export interface SendLeadNotificationParams {
  name: string;
  email: string;
  phone: string;
  businessType: string;
  message: string;
}

export type EmailDeliveryResult =
  | { success: true; method: "smtp" }
  | { success: false; method: "unconfigured" | "failed"; error?: string; ambiguous?: boolean };

export interface SmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  adminEmail: string;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function stripHeaderInjection(value: string): string {
  return value.replace(/[\r\n\0]+/g, " ").replace(/\s+/g, " ").trim();
}

export function formatSafeMailto(email: string): string {
  const cleaned = stripHeaderInjection(email).replace(/\s+/g, "");
  return `mailto:${encodeURIComponent(cleaned)}`;
}

function formatEscapedMultiline(value: string): string {
  return escapeHtml(value).replace(/\r?\n/g, "<br />");
}

export function getSmtpConfig(): SmtpConfig | null {
  const host = process.env.SMTP_HOST?.trim();
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  const rawPort = Number.parseInt(process.env.SMTP_PORT || "587", 10);
  const port = Number.isFinite(rawPort) && rawPort > 0 && rawPort <= 65535 ? rawPort : 587;
  const adminEmail =
    stripHeaderInjection(process.env.ADMIN_EMAIL || siteConfig.email) || siteConfig.email;

  if (
    !host ||
    host === "smtp.mailtrap.io" ||
    !user ||
    user === "placeholder_user" ||
    !pass ||
    pass === "placeholder_password"
  ) {
    return null;
  }

  return {
    host,
    port,
    secure: port === 465,
    user,
    pass,
    adminEmail,
  };
}

export function isSmtpConfigured(): boolean {
  return getSmtpConfig() !== null;
}

export function resetMailTransporter(): void {
  if (cachedTransporter) {
    try {
      cachedTransporter.transporter.close?.();
    } catch {
      // Ignore transporter close errors on teardown
    }
    cachedTransporter = null;
  }
}

function getOrCreateTransporter(smtp: SmtpConfig): Transporter {
  const keyHash = createHash("sha256")
    .update(`${smtp.host}:${smtp.port}:${smtp.secure}:${smtp.user}:${smtp.pass}`)
    .digest("hex");

  if (cachedTransporter && cachedTransporter.keyHash === keyHash) {
    return cachedTransporter.transporter;
  }

  resetMailTransporter();

  const transporter = nodemailer.createTransport({
    host: smtp.host,
    port: smtp.port,
    secure: smtp.secure,
    auth: { user: smtp.user, pass: smtp.pass },
    pool: true,
    maxConnections: 3,
    maxMessages: 50,
    connectionTimeout: SMTP_CONNECTION_TIMEOUT_MS,
    greetingTimeout: SMTP_GREETING_TIMEOUT_MS,
    socketTimeout: SMTP_SOCKET_TIMEOUT_MS,
  });

  cachedTransporter = { keyHash, transporter };
  return transporter;
}

const PRE_DATA_SMTP_COMMANDS = new Set([
  "CONN",
  "GREETING",
  "EHLO",
  "HELO",
  "LHLO",
  "STARTTLS",
  "AUTH",
  "MAIL FROM",
  "RCPT TO",
]);

const PRE_CONNECT_ERROR_CODES = new Set([
  "ECONNREFUSED",
  "ENOTFOUND",
  "EAI_AGAIN",
  "EHOSTUNREACH",
  "ENETUNREACH",
]);

const AMBIGUOUS_SOCKET_ERROR_CODES = new Set([
  "ETIMEDOUT",
  "ECONNRESET",
  "ESOCKET",
  "EPIPE",
]);

export function classifySmtpError(error: unknown): {
  retryable: boolean;
  ambiguous: boolean;
} {
  if (!error || typeof error !== "object") {
    return { retryable: false, ambiguous: false };
  }

  const err = error as { code?: unknown; responseCode?: unknown; command?: unknown };
  const code = typeof err.code === "string" ? err.code.toUpperCase() : "";
  const command = typeof err.command === "string" ? err.command.toUpperCase().trim() : "";
  const responseCode = typeof err.responseCode === "number" ? err.responseCode : 0;

  // Permanent 5xx or authentication failure: never retry.
  if (responseCode >= 500 || code === "EAUTH") {
    return { retryable: false, ambiguous: false };
  }

  // Timeout/disconnect after DATA submission (or with unknown SMTP command phase) is ambiguous:
  // the relay may have accepted the message, so retrying risks duplicate notifications.
  if (command.startsWith("DATA") || command === "BDAT") {
    if (responseCode >= 400 && responseCode < 500) {
      // Explicit 4xx response from server means the server did not commit 250 OK.
      return { retryable: true, ambiguous: false };
    }
    if (AMBIGUOUS_SOCKET_ERROR_CODES.has(code)) {
      return { retryable: false, ambiguous: true };
    }
    return { retryable: false, ambiguous: false };
  }

  // Explicit pre-DATA 4xx temporary server error is safe to retry.
  if (responseCode >= 400 && responseCode < 500) {
    return { retryable: true, ambiguous: false };
  }

  // Pre-connect DNS/refusal errors never reached DATA acceptance.
  if (PRE_CONNECT_ERROR_CODES.has(code)) {
    return { retryable: true, ambiguous: false };
  }

  // Socket timeout/reset is safe to retry only if explicitly proven pre-DATA.
  if (AMBIGUOUS_SOCKET_ERROR_CODES.has(code)) {
    if (command && PRE_DATA_SMTP_COMMANDS.has(command)) {
      return { retryable: true, ambiguous: false };
    }
    return { retryable: false, ambiguous: true };
  }

  return { retryable: false, ambiguous: false };
}

function sanitizeSmtpErrorMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : "Unknown SMTP error";
  return raw
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[redacted-email]")
    .replace(/(password|pass|auth|secret|token)[=:\s]+\S+/gi, "$1=[redacted]")
    .slice(0, 180);
}

async function deliverEmail({
  routeTag,
  subject,
  text,
  html,
  replyTo,
}: {
  routeTag: string;
  subject: string;
  text: string;
  html: string;
  replyTo?: string;
}): Promise<EmailDeliveryResult> {
  const smtp = getSmtpConfig();
  if (!smtp) {
    return { success: false, method: "unconfigured" };
  }

  const mailOptions = {
    from: `"${stripHeaderInjection(siteConfig.name)}" <${smtp.user}>`,
    to: smtp.adminEmail,
    ...(replyTo ? { replyTo: stripHeaderInjection(replyTo) } : {}),
    subject: stripHeaderInjection(subject),
    text,
    html,
  };

  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const transporter = getOrCreateTransporter(smtp);
      await transporter.sendMail(mailOptions);
      return { success: true, method: "smtp" };
    } catch (error) {
      const { retryable, ambiguous } = classifySmtpError(error);
      if (attempt === 1 && retryable) {
        resetMailTransporter();
        await new Promise((resolve) => setTimeout(resolve, SMTP_RETRY_DELAY_MS));
        continue;
      }

      const safeMessage = sanitizeSmtpErrorMessage(error);
      if (ambiguous) {
        console.error(
          `[SMTP Error][${routeTag}] Ambiguous timeout/disconnect at or after DATA phase (skipping retry to prevent duplicate email): ${safeMessage}`
        );
      } else {
        console.error(`[SMTP Error][${routeTag}] Failed to deliver email: ${safeMessage}`);
      }
      return {
        success: false,
        method: "failed",
        error: safeMessage,
        ...(ambiguous ? { ambiguous: true } : {}),
      };
    }
  }

  return { success: false, method: "failed", error: "SMTP delivery exhausted retries." };
}

export async function sendRfqNotification({
  name,
  company,
  email,
  phone,
  productInterest,
  quantity,
  message,
}: SendRfqNotificationParams): Promise<EmailDeliveryResult> {
  const safeName = escapeHtml(name);
  const safeCompany = escapeHtml(company);
  const safeEmailText = escapeHtml(email);
  const safeMailto = formatSafeMailto(email);
  const safePhone = escapeHtml(phone);
  const safeProduct = escapeHtml(productInterest);
  const safeQuantity = escapeHtml(String(quantity));
  const safeMessage = formatEscapedMultiline(message);
  const safeSiteName = escapeHtml(siteConfig.name);

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 640px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 6px; overflow: hidden;">
      <div style="background: #15803d; padding: 20px 24px;">
        <h2 style="color: #ffffff; margin: 0; font-size: 18px;">New RFQ Submission — ${safeSiteName}</h2>
      </div>
      <div style="padding: 24px; background: #ffffff;">
        <table style="width: 100%; border-collapse: collapse;">
          <tr style="background: #f8fafc;"><td style="padding: 10px 12px; border: 1px solid #e2e8f0; font-weight: 600; width: 35%; color: #1e293b;">Contact Name</td><td style="padding: 10px 12px; border: 1px solid #e2e8f0; color: #475569;">${safeName}</td></tr>
          <tr><td style="padding: 10px 12px; border: 1px solid #e2e8f0; font-weight: 600; color: #1e293b;">Company</td><td style="padding: 10px 12px; border: 1px solid #e2e8f0; color: #475569;">${safeCompany}</td></tr>
          <tr style="background: #f8fafc;"><td style="padding: 10px 12px; border: 1px solid #e2e8f0; font-weight: 600; color: #1e293b;">Email</td><td style="padding: 10px 12px; border: 1px solid #e2e8f0; color: #475569;"><a href="${safeMailto}" style="color: #15803d;">${safeEmailText}</a></td></tr>
          <tr><td style="padding: 10px 12px; border: 1px solid #e2e8f0; font-weight: 600; color: #1e293b;">Phone</td><td style="padding: 10px 12px; border: 1px solid #e2e8f0; color: #475569;">${safePhone}</td></tr>
          <tr style="background: #f8fafc;"><td style="padding: 10px 12px; border: 1px solid #e2e8f0; font-weight: 600; color: #1e293b;">Product Interest</td><td style="padding: 10px 12px; border: 1px solid #e2e8f0; color: #475569;">${safeProduct}</td></tr>
          <tr><td style="padding: 10px 12px; border: 1px solid #e2e8f0; font-weight: 600; color: #1e293b;">Quantity Required</td><td style="padding: 10px 12px; border: 1px solid #e2e8f0; color: #475569;">${safeQuantity} units</td></tr>
          <tr style="background: #f8fafc;"><td style="padding: 10px 12px; border: 1px solid #e2e8f0; font-weight: 600; color: #1e293b; vertical-align: top;">Requirements</td><td style="padding: 10px 12px; border: 1px solid #e2e8f0; color: #475569;">${safeMessage}</td></tr>
        </table>
      </div>
      <div style="background: #f1f5f9; padding: 14px 24px; border-top: 1px solid #e2e8f0; font-size: 12px; color: #64748b;">
        Sent automatically by ${safeSiteName} RFQ System
      </div>
    </div>
  `;

  const text = [
    `New RFQ Submission — ${siteConfig.name}`,
    `Name: ${stripHeaderInjection(name)}`,
    `Company: ${stripHeaderInjection(company)}`,
    `Email: ${stripHeaderInjection(email)}`,
    `Phone: ${stripHeaderInjection(phone)}`,
    `Product: ${stripHeaderInjection(productInterest)}`,
    `Qty: ${quantity}`,
    `Message:\n${message}`,
  ].join("\n");

  return deliverEmail({
    routeTag: "rfq",
    subject: `New RFQ: ${productInterest} – ${company} (Qty: ${quantity})`,
    text,
    html,
    replyTo: email,
  });
}

export async function sendLeadNotification({
  name,
  email,
  phone,
  businessType,
  message,
}: SendLeadNotificationParams): Promise<EmailDeliveryResult> {
  const safeName = escapeHtml(name);
  const safeEmailText = escapeHtml(email);
  const safeMailto = formatSafeMailto(email);
  const safePhone = escapeHtml(phone);
  const safeBusinessType = escapeHtml(businessType);
  const safeMessage = formatEscapedMultiline(message);
  const safeSiteName = escapeHtml(siteConfig.name);

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 640px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 6px; overflow: hidden;">
      <div style="background: #15803d; padding: 20px 24px;">
        <h2 style="color: #ffffff; margin: 0; font-size: 18px;">New Website Enquiry — ${safeSiteName}</h2>
      </div>
      <div style="padding: 24px; background: #ffffff;">
        <table style="width: 100%; border-collapse: collapse;">
          <tr style="background: #f8fafc;"><td style="padding: 10px 12px; border: 1px solid #e2e8f0; font-weight: 600; width: 35%; color: #1e293b;">Name</td><td style="padding: 10px 12px; border: 1px solid #e2e8f0; color: #475569;">${safeName}</td></tr>
          <tr><td style="padding: 10px 12px; border: 1px solid #e2e8f0; font-weight: 600; color: #1e293b;">Email</td><td style="padding: 10px 12px; border: 1px solid #e2e8f0; color: #475569;"><a href="${safeMailto}" style="color: #15803d;">${safeEmailText}</a></td></tr>
          <tr style="background: #f8fafc;"><td style="padding: 10px 12px; border: 1px solid #e2e8f0; font-weight: 600; color: #1e293b;">Phone</td><td style="padding: 10px 12px; border: 1px solid #e2e8f0; color: #475569;">${safePhone}</td></tr>
          <tr><td style="padding: 10px 12px; border: 1px solid #e2e8f0; font-weight: 600; color: #1e293b;">Product / Service</td><td style="padding: 10px 12px; border: 1px solid #e2e8f0; color: #475569;">${safeBusinessType}</td></tr>
          <tr style="background: #f8fafc;"><td style="padding: 10px 12px; border: 1px solid #e2e8f0; font-weight: 600; color: #1e293b; vertical-align: top;">Requirements</td><td style="padding: 10px 12px; border: 1px solid #e2e8f0; color: #475569;">${safeMessage}</td></tr>
        </table>
      </div>
      <div style="background: #f1f5f9; padding: 14px 24px; border-top: 1px solid #e2e8f0; font-size: 12px; color: #64748b;">
        Sent automatically by ${safeSiteName} Website Enquiry Form
      </div>
    </div>
  `;

  const text = [
    `New Enquiry — ${siteConfig.name}`,
    `Name: ${stripHeaderInjection(name)}`,
    `Email: ${stripHeaderInjection(email)}`,
    `Phone: ${stripHeaderInjection(phone)}`,
    `Product: ${stripHeaderInjection(businessType)}`,
    `Message:\n${message}`,
  ].join("\n");

  return deliverEmail({
    routeTag: "leads",
    subject: `New Enquiry: ${businessType} – ${name}`,
    text,
    html,
    replyTo: email,
  });
}
