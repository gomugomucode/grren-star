/**
 * @jest-environment node
 */
const mockSendMail = jest.fn();
const mockClose = jest.fn();
const mockCreateTransport = jest.fn((...args: unknown[]) => {
  void args;
  return {
    sendMail: (...mailArgs: unknown[]) => mockSendMail(...mailArgs),
    close: () => mockClose(),
  };
});

jest.mock("nodemailer", () => ({
  __esModule: true,
  default: {
    createTransport: (...args: unknown[]) => mockCreateTransport(...args),
  },
}));

import {
  SMTP_CONNECTION_TIMEOUT_MS,
  SMTP_GREETING_TIMEOUT_MS,
  SMTP_SOCKET_TIMEOUT_MS,
  escapeHtml,
  formatSafeMailto,
  isSmtpConfigured,
  resetMailTransporter,
  sendLeadNotification,
  sendRfqNotification,
  stripHeaderInjection,
} from "@/lib/mail";
import { siteConfig } from "@/lib/site-config";

describe("mail delivery and escaping", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    resetMailTransporter();
    mockSendMail.mockReset();
    mockClose.mockReset();
    mockCreateTransport.mockClear();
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

  it("configures SMTP timeouts, reuses transporter across calls, and retries transient failures once", async () => {
    process.env.SMTP_HOST = "smtp.example.com";
    process.env.SMTP_PORT = "587";
    process.env.SMTP_USER = "mailer@greenstarsuppliers.com.np";
    process.env.SMTP_PASS = "super-secret";

    mockSendMail.mockResolvedValue({ messageId: "ok-1" });

    await sendLeadNotification({
      name: "Buyer One",
      email: "one@example.com",
      phone: "9800001111",
      businessType: "Sliding Gate",
      message: "Quote 1",
    });
    await sendLeadNotification({
      name: "Buyer Two",
      email: "two@example.com",
      phone: "9800002222",
      businessType: "Boom Barrier",
      message: "Quote 2",
    });

    expect(mockCreateTransport).toHaveBeenCalledTimes(1);
    expect(mockCreateTransport).toHaveBeenCalledWith(
      expect.objectContaining({
        pool: true,
        connectionTimeout: SMTP_CONNECTION_TIMEOUT_MS,
        greetingTimeout: SMTP_GREETING_TIMEOUT_MS,
        socketTimeout: SMTP_SOCKET_TIMEOUT_MS,
      })
    );
    expect(mockSendMail).toHaveBeenCalledTimes(2);

    // Pre-DATA transient failure (CONN ETIMEDOUT / ECONNREFUSED) triggers 1 automatic retry then succeeds
    mockSendMail.mockReset();
    const transientErr = Object.assign(new Error("Connection timeout"), {
      code: "ETIMEDOUT",
      command: "CONN",
    });
    mockSendMail
      .mockRejectedValueOnce(transientErr)
      .mockResolvedValueOnce({ messageId: "ok-after-retry" });

    const retryRes = await sendLeadNotification({
      name: "Buyer Three",
      email: "three@example.com",
      phone: "9800003333",
      businessType: "Swing Gate",
      message: "Retry check",
    });
    expect(retryRes).toEqual({ success: true, method: "smtp" });
    expect(mockSendMail).toHaveBeenCalledTimes(2);
  });

  it("caps retry attempts at 2 on repeated pre-connect failures and never retries ambiguous post-DATA timeouts", async () => {
    const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    process.env.SMTP_HOST = "smtp.example.com";
    process.env.SMTP_USER = "mailer@greenstarsuppliers.com.np";
    process.env.SMTP_PASS = "super-secret";

    // Persistent pre-connect ECONNREFUSED attempts at most 2 deliveries
    mockSendMail.mockRejectedValue(
      Object.assign(new Error("Connection refused"), { code: "ECONNREFUSED" })
    );
    const refusedRes = await sendLeadNotification({
      name: "Buyer Four",
      email: "four@example.com",
      phone: "9800004444",
      businessType: "Boom Barrier",
      message: "Persistent pre-connect error",
    });
    expect(refusedRes).toEqual({
      success: false,
      method: "failed",
      error: "Connection refused",
    });
    expect(mockSendMail).toHaveBeenCalledTimes(2);

    // Ambiguous post-DATA timeout (command=DATA END) must NOT retry to avoid duplicate emails
    mockSendMail.mockReset();
    mockSendMail.mockRejectedValue(
      Object.assign(new Error("Socket timeout waiting for 250 OK"), {
        code: "ETIMEDOUT",
        command: "DATA END",
      })
    );
    const dataTimeoutRes = await sendLeadNotification({
      name: "Buyer Five",
      email: "five@example.com",
      phone: "9800005555",
      businessType: "Sliding Gate",
      message: "Post-DATA timeout",
    });
    expect(dataTimeoutRes).toEqual({
      success: false,
      method: "failed",
      ambiguous: true,
      error: "Socket timeout waiting for 250 OK",
    });
    expect(mockSendMail).toHaveBeenCalledTimes(1);

    // Timeout with unknown phase (no command) is also treated as ambiguous (no retry)
    mockSendMail.mockReset();
    mockSendMail.mockRejectedValue(
      Object.assign(new Error("Socket timeout"), { code: "ETIMEDOUT" })
    );
    const unknownTimeoutRes = await sendLeadNotification({
      name: "Buyer Six",
      email: "six@example.com",
      phone: "9800006666",
      businessType: "Rolling Shutter",
      message: "Unknown phase timeout",
    });
    expect(unknownTimeoutRes).toEqual({
      success: false,
      method: "failed",
      ambiguous: true,
      error: "Socket timeout",
    });
    expect(mockSendMail).toHaveBeenCalledTimes(1);

    errorSpy.mockRestore();
  });

  it("does not retry permanent 5xx SMTP rejections and redacts email addresses in failure logs", async () => {
    const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    process.env.SMTP_HOST = "smtp.example.com";
    process.env.SMTP_USER = "mailer@greenstarsuppliers.com.np";
    process.env.SMTP_PASS = "super-secret";

    const permanentErr = Object.assign(
      new Error("550 5.1.1 Recipient <secretbuyer@example.com> rejected"),
      { responseCode: 550 }
    );
    mockSendMail.mockRejectedValue(permanentErr);

    const res = await sendLeadNotification({
      name: "Buyer",
      email: "secretbuyer@example.com",
      phone: "9800004444",
      businessType: "Sliding Gate",
      message: "Check 550 rejection",
    });

    expect(res.success).toBe(false);
    expect(res.method).toBe("failed");
    expect(mockSendMail).toHaveBeenCalledTimes(1);
    expect(String(errorSpy.mock.calls[0][0])).not.toContain("secretbuyer@example.com");
    errorSpy.mockRestore();
  });
});
