import { products } from "@/lib/products";
import { servicePages } from "@/lib/services";
import { siteConfig } from "@/lib/site-config";

export type PresetSource = {
  title: string;
  url: string;
};

export type PresetResponse = {
  answer: string;
  sources: PresetSource[];
};

const PRODUCT_KEYWORDS = [
  "sliding gate",
  "swing gate",
  "rolling shutter",
  "boom barrier",
  "garage door",
  "glass door",
  "curtain",
  "sensor",
  "flap barrier",
  "turnstile",
  "smart home",
  "access control",
  "video door",
];

function normalizeQuery(query: string): string {
  return query
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function mentionsSpecificProduct(normalized: string): boolean {
  return PRODUCT_KEYWORDS.some((keyword) => normalized.includes(keyword));
}

function isGreeting(normalized: string): boolean {
  return /^(hi|hello|hey|yo|namaste|namaskar|hlo|helo|good morning|good afternoon|good evening|k xa|kasto xa|kasto cha|how are you)(\s+(there|bot|assistant|greenstar|sir|madam|bro|team))?$/.test(
    normalized
  );
}

function isAboutBot(normalized: string): boolean {
  return (
    /\b(who are you|what are you|about yourself|tell me about yourself|tell me about you|about bot|about the bot|what can you do|how can you help|your name|are you a bot)\b/.test(
      normalized
    ) ||
    normalized === "help" ||
    normalized === "bot"
  );
}

function isThanks(normalized: string): boolean {
  return /^(thanks|thank you|thx|dhanyabad|ok thanks|okay thanks|bye|goodbye)(\s+.*)?$/.test(
    normalized
  );
}

function isProductOverview(normalized: string): boolean {
  if (mentionsSpecificProduct(normalized)) return false;
  return (
    /\b(what|which|show|list|see|browse|all|available|your)\b.*\b(products?|items?|systems?|catalog|catalogue)\b/.test(
      normalized
    ) ||
    /\bproducts?\b.*\b(can i see|do you have|do you sell|do you offer|available)\b/.test(
      normalized
    ) ||
    /\bwhat do you (sell|have|offer|supply)\b/.test(normalized) ||
    normalized === "products" ||
    normalized === "product" ||
    normalized === "product list"
  );
}

function isServiceOverview(normalized: string): boolean {
  if (mentionsSpecificProduct(normalized)) return false;
  return (
    /\b(what|which|show|list|see|all|your)\b.*\b(services?|installation)\b/.test(
      normalized
    ) ||
    /\b(do you|can you)\b.*\binstall\b/.test(normalized) ||
    normalized === "services" ||
    normalized === "service"
  );
}

function isLocationOrHours(normalized: string): boolean {
  return (
    /\b(where are you|your location|location|address|butwal|business hours|opening hours|open hours|office hours|when are you open|working hours|delivery|deliver across nepal|contact details?|phone number|email address)\b/.test(
      normalized
    ) && !mentionsSpecificProduct(normalized)
  );
}

function isHowToOrder(normalized: string): boolean {
  return (
    /\b(how to order|how do i order|how can i order|can i order|place an order|how to buy|request a quote|get a quote|rfq)\b/.test(
      normalized
    ) && !mentionsSpecificProduct(normalized)
  );
}

/**
 * Returns an instant pre-formed response for common greetings and simple FAQs
 * without consuming Gemini API quota or requiring GEMINI_API_KEY.
 */
export function matchPresetResponse(query: string): PresetResponse | null {
  const normalized = normalizeQuery(query);
  if (!normalized) return null;

  if (isGreeting(normalized)) {
    return {
      answer: `Hello! I'm the ${siteConfig.shortName} assistant. Ask me what products we offer, how to use or install them, our location, or how to order.`,
      sources: [
        { title: "Browse All Products", url: "/products" },
        { title: "Contact & Order", url: "/contact" },
      ],
    };
  }

  if (isAboutBot(normalized)) {
    return {
      answer: `I'm the ${siteConfig.name} support assistant. I help you explore our entrance and home automation products, check installation or usage info, and connect with our team in ${siteConfig.coverage}.`,
      sources: [
        { title: "Browse All Products", url: "/products" },
        { title: "About Greenstar", url: "/about" },
      ],
    };
  }

  if (isThanks(normalized)) {
    return {
      answer: `You're welcome! Ask anytime if you want to check another product, or reach our team directly at ${siteConfig.phoneDisplay}.`,
      sources: [{ title: "Contact Us", url: "/contact" }],
    };
  }

  if (isProductOverview(normalized)) {
    const previewTitles = products
      .slice(0, 5)
      .map((item) => item.title)
      .join(", ");
    return {
      answer: `We supply ${products.length} automation systems including ${previewTitles}, and more. Open our Products page to view them all or ask about any item by name.`,
      sources: [
        { title: "Browse All Products", url: "/products" },
        { title: "Our Services", url: "/services" },
      ],
    };
  }

  if (isServiceOverview(normalized)) {
    const serviceTitles = servicePages.map((item) => item.title).join(", ");
    return {
      answer: `We provide ${serviceTitles} with consultation and support from ${siteConfig.address.full} across ${siteConfig.coverage}.`,
      sources: [
        { title: "Our Services", url: "/services" },
        { title: "Contact Us", url: "/contact" },
      ],
    };
  }

  if (isLocationOrHours(normalized)) {
    return {
      answer: `We are based in ${siteConfig.address.full} (${siteConfig.address.region}) and supply across ${siteConfig.coverage}. Hours: ${siteConfig.businessHours}. Call ${siteConfig.phoneDisplay} or email ${siteConfig.email}.`,
      sources: [
        { title: "Contact & Location", url: "/contact" },
        { title: "About Greenstar", url: "/about" },
      ],
    };
  }

  if (isHowToOrder(normalized)) {
    return {
      answer: `You can order by calling ${siteConfig.phoneDisplay}, messaging us on WhatsApp, or submitting an enquiry on our Contact page for availability and pricing.`,
      sources: [
        { title: "Contact & RFQ", url: "/contact" },
        { title: "Browse All Products", url: "/products" },
      ],
    };
  }

  return null;
}
