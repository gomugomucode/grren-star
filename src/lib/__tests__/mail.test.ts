/**
 * @jest-environment node
 */
const mockSendMail = jest.fn();

jest.mock("nodemailer", () => ({
  __esModule: true,
  default: {
    createTransport: jest.fn(() => ({
      sendMail: (...args: unknown[]) => mockSendMail(...args),
    })),
  },
}));

import {
  escapeHtml,
  formatSafeMailto,
  isSmtpConfigured,
  sendLeadNotification,
  sendRfqNotification,
  stripHeaderInjection,
} from "@/lib/mail";
import { siteConfig } from "@/lib/site-config";

describe("mail delivery and escaping", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    mockSendMail.mockReset();
    process.env = { ...originalEnv };
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it("escapes HTML special characters and prevents header/mailto injection", () => {
    expect(escapeHtml(`<script>alert("xss")</script> & 'test'`)).toBe(
      "&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt; &amp; &#39;test&#39;"
    );
    expect(stripHeaderInjection("Hello\r\nBcc: evil@attacker.com\n")).toBe(
      "Hello Bcc: evil@attacker.com"
    );
    expect(formatSafeMailto(`user+test@example.com\r\n`)).toBe(
      "mailto:user%2Btest%40example.com"
    );
  });

  it("returns unconfigured without logging fake success when SMTP is not set", async () => {
    delete process.env.SMTP_HOST;
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASS;

    expect(isSmtpConfigured()).toBe(false);

    const leadRes = await sendLeadNotification({
      name: "Sita",
      email: "sita@example.com",
      phone: "9840913391",
      businessType: "Automatic Sliding Gate",
      message: "Need gate motor quote",
    });

    expect(leadRes).toEqual({ success: false, method: "unconfigured" });
    expect(mockSendMail).not.toHaveBeenCalled();
  });

  it("escapes user fields and uses Greenstar branding when sending RFQ and lead emails", async () => {
    process.env.SMTP_HOST = "smtp.example.com";
    process.env.SMTP_PORT = "587";
    process.env.SMTP_USER = "mailer@greenstarsuppliers.com.np";
    process.env.SMTP_PASS = "super-secret";
    process.env.ADMIN_EMAIL = "sales@greenstarsuppliers.com.np";
    mockSendMail.mockResolvedValue({ messageId: "ok" });

    const rfqRes = await sendRfqNotification({
      name: `<img src=x onerror="alert(1)">`,
      company: "Nepal & Co.\r\nBcc: bad@example.com",
      email: "buyer@example.com",
      phone: "+977 9840913391",
      productInterest: `<b>Sliding Gate</b>`,
      quantity: 3,
      message: `Line 1\n<script>bad()</script>`,
    });

    expect(rfqRes).toEqual({ success: true, method: "smtp" });
    expect(mockSendMail).toHaveBeenCalledTimes(1);

    const payload = mockSendMail.mock.calls[0][0] as {
      from: string;
      to: string;
      subject: string;
      html: string;
      text: string;
    };
    expect(payload.to).toBe("sales@greenstarsuppliers.com.np");
    expect(payload.from).toContain(siteConfig.name);
    expect(payload.subject).not.toMatch(/[\r\n]/);
    expect(payload.html).toContain(siteConfig.name);
    expect(payload.html).not.toContain("Apex Automation");
    expect(payload.html).not.toContain("admin@apexautomation.com");
    expect(payload.html).not.toContain("<script>");
    expect(payload.html).not.toContain("<img ");
    expect(payload.html).toContain("&lt;img src=x onerror=&quot;alert(1)&quot;&gt;");
    expect(payload.html).toContain("&lt;script&gt;bad()&lt;/script&gt;");
    expect(payload.text).toContain("New RFQ Submission");
  });

  it("returns failed without logging raw PII when SMTP throws", async () => {
    process.env.SMTP_HOST = "smtp.example.com";
    process.env.SMTP_USER = "mailer@greenstarsuppliers.com.np";
    process.env.SMTP_PASS = "secret";
    mockSendMail.mockRejectedValue(new Error("Connection refused"));
    const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});

    const res = await sendLeadNotification({
      name: "Secret Customer",
      email: "private-customer@example.com",
      phone: "9800001111",
      businessType: "Boom Barrier",
      message: "Confidential site note",
    });

    expect(res).toEqual({
      success: false,
      method: "failed",
      error: "Connection refused",
    });
    expect(errorSpy).toHaveBeenCalledTimes(1);
    const logged = String(errorSpy.mock.calls[0][0]);
    expect(logged).not.toContain("private-customer@example.com");
    expect(logged).not.toContain("9800001111");
    expect(logged).not.toContain("Confidential site note");
    errorSpy.mockRestore();
  });
});
