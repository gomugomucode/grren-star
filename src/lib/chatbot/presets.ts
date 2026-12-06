import { products } from "@/lib/products";
import { servicePages } from "@/lib/services";
import { siteConfig } from "@/lib/site-config";

export type PresetSource = {
  title: string;
  url: string;
};

export type PresetSection = {
  heading: string;
  items: string[];
};

export type PresetAnswer = {
  title: string;
  summary: string;
  sections: PresetSection[];
};

export type PresetResponse = {
  answer: PresetAnswer;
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
 * Returns a structured pre-formed response for common greetings and overview FAQs
 * without consuming Gemini API quota or requiring GEMINI_API_KEY.
 */
export function matchPresetResponse(query: string): PresetResponse | null {
  const normalized = normalizeQuery(query);
  if (!normalized) return null;

  if (isGreeting(normalized)) {
    return {
      answer: {
        title: `${siteConfig.name} Support`,
        summary: `Hello! Ask me about our automation products, how to use or install them, our location in ${siteConfig.address.full}, or how to order.`,
        sections: [
          {
            heading: "Quick topics",
            items: [
              "Product overview, usage, and installation guidance",
              "Entrance, gate, boom barrier, and smart home systems",
              "Location, business hours, and ordering options",
            ],
          },
        ],
      },
      sources: [
        { title: "All Products", url: "/products" },
        { title: "Contact & Order", url: "/contact" },
      ],
    };
  }

  if (isAboutBot(normalized)) {
    return {
      answer: {
        title: `${siteConfig.name} Assistant`,
        summary: `I help you explore ${siteConfig.name} entrance and home automation products, check installation or usage info, and reach our team across ${siteConfig.coverage}.`,
        sections: [
          {
            heading: "What I can answer",
            items: [
              "Details on gates, shutters, boom barriers, and smart home systems",
              "Usage steps and highlights from our catalog",
              "Butwal showroom hours and ordering channels",
            ],
          },
        ],
      },
      sources: [
        { title: "All Products", url: "/products" },
        { title: "About Us", url: "/about" },
      ],
    };
  }

  if (isThanks(normalized)) {
    return {
      answer: {
        title: `Glad to help`,
        summary: `Let me know if you want to check another automation system, or contact our team directly for availability and pricing.`,
        sections: [],
      },
      sources: [{ title: "Contact Us", url: "/contact" }],
    };
  }

  if (isProductOverview(normalized)) {
    return {
      answer: {
        title: "Automation Products",
        summary: `We supply ${products.length} entrance and home automation systems across ${siteConfig.coverage}.`,
        sections: [
          {
            heading: "Featured Systems",
            items: products.slice(0, 5).map((item) => item.title),
          },
        ],
      },
      sources: [
        { title: "All Products", url: "/products" },
        { title: "Services", url: "/services" },
      ],
    };
  }

  if (isServiceOverview(normalized)) {
    return {
      answer: {
        title: "Automation Services",
        summary: `We provide consultation, supply, and support from ${siteConfig.address.full} across ${siteConfig.coverage}.`,
        sections: [
          {
            heading: "Service Areas",
            items: servicePages.slice(0, 5).map((item) => item.title),
          },
        ],
      },
      sources: [
        { title: "Services", url: "/services" },
        { title: "Contact Us", url: "/contact" },
      ],
    };
  }

  if (isLocationOrHours(normalized)) {
    return {
      answer: {
        title: `${siteConfig.name} Location & Hours`,
        summary: `We are based in ${siteConfig.address.full} (${siteConfig.address.region}) and deliver across ${siteConfig.coverage}.`,
        sections: [
          {
            heading: "Business Info",
            items: [
              `Address: ${siteConfig.address.full}, ${siteConfig.address.region}`,
              `Business Hours: ${siteConfig.businessHours}`,
              `Service Coverage: ${siteConfig.coverage}`,
            ],
          },
        ],
      },
      sources: [
        { title: "Contact & Location", url: "/contact" },
        { title: "About Us", url: "/about" },
      ],
    };
  }

  if (isHowToOrder(normalized)) {
    return {
      answer: {
        title: "How to Order",
        summary:
          "Reach our team by phone, WhatsApp, or our Contact & RFQ page for product availability, site guidance, and pricing.",
        sections: [
          {
            heading: "Ordering Steps",
            items: [
              "Call or message us on WhatsApp with the system you need",
              "Share your gate or entrance details for sizing guidance",
              "Confirm pricing and delivery anywhere in Nepal",
            ],
          },
        ],
      },
      sources: [
        { title: "Contact & RFQ", url: "/contact" },
        { title: "All Products", url: "/products" },
      ],
    };
  }

  return null;
}
