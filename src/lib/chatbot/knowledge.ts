import { products, type Product } from "@/lib/products";
import { servicePages } from "@/lib/services";

export type KnowledgeDocument = {
  id: string;
  title: string;
  url: string;
  text: string;
};

const NON_TEXT_KEYS = new Set(["slug", "image", "icon", "href", "url", "title"]);

function ensureSentenceEnding(segment: string): string {
  const trimmed = segment.trim();
  if (!trimmed) return "";
  return /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`;
}

function collectTextSegments(value: unknown): string[] {
  if (typeof value === "string") {
    const formatted = ensureSentenceEnding(value);
    return formatted ? [formatted] : [];
  }

  if (Array.isArray(value)) {
    return value.flatMap((item) => collectTextSegments(item));
  }

  if (value && typeof value === "object") {
    const segments: string[] = [];
    for (const [key, entry] of Object.entries(value)) {
      if (NON_TEXT_KEYS.has(key)) continue;
      if (typeof entry === "function") continue;
      segments.push(...collectTextSegments(entry));
    }
    return segments;
  }

  return [];
}

export function flattenProductDocument(product: Product): KnowledgeDocument {
  const segments = collectTextSegments(product);
  return {
    id: `product:${product.slug}`,
    title: product.title,
    url: `/products/${product.slug}`,
    text: segments.join(" ").replace(/\s+/g, " ").trim(),
  };
}

export function flattenServiceDocument(
  service: (typeof servicePages)[number]
): KnowledgeDocument {
  const segments = collectTextSegments(service);
  return {
    id: `service:${service.slug}`,
    title: service.title,
    url: `/services/${service.slug}`,
    text: segments.join(" ").replace(/\s+/g, " ").trim(),
  };
}

export function buildKnowledgeBase(): KnowledgeDocument[] {
  return [
    ...products.map(flattenProductDocument),
    ...servicePages.map(flattenServiceDocument),
  ];
}

export const knowledgeBase: KnowledgeDocument[] = buildKnowledgeBase();
