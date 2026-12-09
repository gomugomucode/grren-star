import nodemailer from "nodemailer";
import { siteConfig } from "./site-config";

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
  | { success: false; method: "unconfigured" | "failed"; error?: string };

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

  try {
    const transporter = nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.secure,
      auth: { user: smtp.user, pass: smtp.pass },
    });

    await transporter.sendMail({
      from: `"${stripHeaderInjection(siteConfig.name)}" <${smtp.user}>`,
      to: smtp.adminEmail,
      ...(replyTo ? { replyTo: stripHeaderInjection(replyTo) } : {}),
      subject: stripHeaderInjection(subject),
      text,
      html,
    });

    return { success: true, method: "smtp" };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown SMTP error";
    console.error(`[SMTP Error][${routeTag}] Failed to deliver email: ${message}`);
    return { success: false, method: "failed", error: message };
  }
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
