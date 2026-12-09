/**
 * @jest-environment node
 */
import {
  isHoneypotTriggered,
  isValidInternationalPhone,
  LeadSchema,
  parseJsonRequestBody,
  RfqSchema,
} from "@/lib/validation";

describe("validation schemas and helpers", () => {
  it("accepts valid Nepali and international phone formats and rejects invalid ones", () => {
    expect(isValidInternationalPhone("+977 9840913391")).toBe(true);
    expect(isValidInternationalPhone("9840913391")).toBe(true);
    expect(isValidInternationalPhone("071-540123")).toBe(true);
    expect(isValidInternationalPhone("+1 (800) 555-0199")).toBe(true);
    expect(isValidInternationalPhone("12345")).toBe(false);
    expect(isValidInternationalPhone("not-a-phone")).toBe(false);
  });

  it("normalizes whitespace and rejects oversized lead payloads", () => {
    const valid = LeadSchema.safeParse({
      name: "  Ram   Thapa  ",
      email: "  RAM@Example.COM ",
      phone: "  +977  9840913391 ",
      businessType: " Automatic  Sliding Gate ",
      message: "  Need pricing   for Butwal site.\r\nThank you.  ",
      source: "  contact_page ",
    });

    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.name).toBe("Ram Thapa");
      expect(valid.data.email).toBe("ram@example.com");
      expect(valid.data.phone).toBe("+977 9840913391");
      expect(valid.data.businessType).toBe("Automatic Sliding Gate");
      expect(valid.data.message).toBe("Need pricing for Butwal site.\nThank you.");
      expect(valid.data.source).toBe("contact_page");
    }

    const tooLong = LeadSchema.safeParse({
      name: "A".repeat(101),
      email: "ram@example.com",
      phone: "9840913391",
      businessType: "Sliding Gate",
      message: "Valid message",
    });
    expect(tooLong.success).toBe(false);
  });

  it("enforces positive integer bounded quantity in RfqSchema", () => {
    expect(
      RfqSchema.safeParse({
        name: "Sita Rai",
        company: "Butwal Mart",
        email: "sita@butwalmart.com",
        phone: "9841234567",
        productInterest: "Boom Barrier",
        quantity: "4",
        message: "Need barrier arm 4m",
      }).success
    ).toBe(true);

    expect(
      RfqSchema.safeParse({
        name: "Sita Rai",
        company: "Butwal Mart",
        email: "sita@butwalmart.com",
        phone: "9841234567",
        productInterest: "Boom Barrier",
        quantity: 0,
        message: "Need barrier arm 4m",
      }).success
    ).toBe(false);

    expect(
      RfqSchema.safeParse({
        name: "Sita Rai",
        company: "Butwal Mart",
        email: "sita@butwalmart.com",
        phone: "9841234567",
        productInterest: "Boom Barrier",
        quantity: 100_001,
        message: "Need barrier arm 4m",
      }).success
    ).toBe(false);
  });

  it("rejects malformed or non-object JSON and detects honeypot", async () => {
    const badReq = new Request("http://localhost/api/leads", {
      method: "POST",
      body: "{bad-json",
    });
    const badRes = await parseJsonRequestBody(badReq);
    expect(badRes.ok).toBe(false);

    const arrayReq = new Request("http://localhost/api/leads", {
      method: "POST",
      body: "[]",
    });
    const arrayRes = await parseJsonRequestBody(arrayReq);
    expect(arrayRes.ok).toBe(false);

    expect(isHoneypotTriggered("")).toBe(false);
    expect(isHoneypotTriggered("https://spam.example")).toBe(true);
  });
});
