/**
 * @jest-environment node
 */
import {
  buildKnowledgeBase,
  flattenProductDocument,
} from "@/lib/chatbot/knowledge";
import { products } from "@/lib/products";
import { servicePages } from "@/lib/services";
import { siteConfig } from "@/lib/site-config";
import { POST } from "@/app/api/chat/route";

function makeChatRequest(body: unknown, ip = "198.51.100.1"): Request {
  return new Request("http://localhost:3000/api/chat", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-forwarded-for": ip,
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("chatbot knowledge builder", () => {
  it("builds searchable documents from products and services without non-text fields", () => {
    const docs = buildKnowledgeBase();
    expect(docs).toHaveLength(products.length + servicePages.length);

    const gateDoc = docs.find((doc) => doc.id === "product:automatic-sliding-gate");
    expect(gateDoc).toBeDefined();
    expect(gateDoc?.url).toBe("/products/automatic-sliding-gate");
    expect(gateDoc?.text).toContain("Smooth, secure operation");
    expect(gateDoc?.text).not.toContain("/slidinggate.jpg");

    const serviceDoc = docs.find((doc) => doc.id === "service:boom-barrier-nepal");
    expect(serviceDoc).toBeDefined();
    expect(serviceDoc?.url).toBe("/services/boom-barrier-nepal");
    expect(serviceDoc?.text).toContain("manual override keys");
  });

  it("automatically flattens optional installation and faq fields when added to a product", () => {
    const extendedDoc = flattenProductDocument({
      ...products[0],
      installation: ["Mount the steel gear rack level along the gate leaf."],
      faq: [
        {
          question: "What power supply is needed?",
          answer: "Standard 220V AC single-phase supply is supported.",
        },
      ],
    });

    expect(extendedDoc.text).toContain("Mount the steel gear rack level along the gate leaf.");
    expect(extendedDoc.text).toContain("What power supply is needed?");
    expect(extendedDoc.text).toContain("Standard 220V AC single-phase supply is supported.");
  });
});

describe("POST /api/chat", () => {
  it("returns found: true with matching product url and sentence-trimmed answer", async () => {
    const response = await POST(
      makeChatRequest({ q: "Automatic Sliding Gate" }, "198.51.100.10")
    );
    expect(response.status).toBe(200);

    const payload = (await response.json()) as {
      found: boolean;
      answer: string;
      sources: { title: string; url: string }[];
    };

    expect(payload.found).toBe(true);
    expect(payload.sources.length).toBeGreaterThan(0);
    expect(payload.sources.length).toBeLessThanOrEqual(3);
    expect(payload.sources[0]?.url).toBe("/products/automatic-sliding-gate");
    expect(payload.answer.length).toBeLessThanOrEqual(600);
    expect(/[.!?…]$/.test(payload.answer)).toBe(true);
  });

  it("returns found: false with call and WhatsApp contact info for unrelated queries or gibberish", async () => {
    for (const q of ["zxqvbnm plokijuhy", "price of bitcoin"]) {
      const response = await POST(makeChatRequest({ q }, `198.51.100.${q.length}`));
      expect(response.status).toBe(200);

      const payload = (await response.json()) as {
        found: boolean;
        message: string;
        phone: string;
        whatsapp: string;
      };

      expect(payload.found).toBe(false);
      expect(payload.phone).toBe(siteConfig.phoneDisplay);
      expect(payload.message).toContain(siteConfig.phoneDisplay);
      expect(payload.whatsapp).toContain(`https://wa.me/${siteConfig.whatsapp}?text=`);
      expect(payload.whatsapp).toContain(encodeURIComponent(q));
    }
  });

  it("returns 400 for empty or over-300-character queries", async () => {
    const emptyRes = await POST(makeChatRequest({ q: "   " }, "198.51.100.12"));
    expect(emptyRes.status).toBe(400);

    const longRes = await POST(
      makeChatRequest({ q: "a".repeat(301) }, "198.51.100.13")
    );
    expect(longRes.status).toBe(400);

    const badJsonRes = await POST(
      makeChatRequest("{not-json", "198.51.100.14")
    );
    expect(badJsonRes.status).toBe(400);
  });

  it("rate limits after 20 requests per minute from the same IP", async () => {
    const ip = "198.51.100.99";
    for (let i = 0; i < 20; i += 1) {
      const res = await POST(makeChatRequest({ q: "boom barrier" }, ip));
      expect(res.status).toBe(200);
    }

    const blocked = await POST(makeChatRequest({ q: "boom barrier" }, ip));
    expect(blocked.status).toBe(429);
  });
});
