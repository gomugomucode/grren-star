import {
  aboutPageContent,
  aboutSectionContent,
  trustSectionContent,
} from "@/lib/about";
import {
  heroContent,
  homepageFaqs,
  productsSectionContent,
} from "@/lib/home-content";
import { products, type Product } from "@/lib/products";
import { servicePages } from "@/lib/services";
import { siteConfig } from "@/lib/site-config";

export type KnowledgeDocument = {
  id: string;
  title: string;
  url: string;
  text: string;
};

const NON_TEXT_KEYS = new Set([
  "slug",
  "image",
  "icon",
  "iconKey",
  "href",
  "url",
  "title",
]);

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

function joinSegments(segments: string[]): string {
  return segments.join(" ").replace(/\s+/g, " ").trim();
}

export function flattenProductDocument(product: Product): KnowledgeDocument {
  const segments = collectTextSegments(product);
  return {
    id: `product:${product.slug}`,
    title: product.title,
    url: `/products/${product.slug}`,
    text: joinSegments(segments),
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
    text: joinSegments(segments),
  };
}

export function buildCompanyInfoDocument(): KnowledgeDocument {
  const segments = [
    `${siteConfig.name} (${siteConfig.tagline}).`,
    siteConfig.description,
    `Location and address: ${siteConfig.address.full}, ${siteConfig.address.region}, ${siteConfig.address.country}.`,
    `Service coverage: ${siteConfig.coverage}.`,
    `Business hours: ${siteConfig.businessHours}.`,
    `Email: ${siteConfig.email}.`,
    `Phone: ${siteConfig.phoneDisplay}.`,
  ].map(ensureSentenceEnding);

  return {
    id: "company-info",
    title: `${siteConfig.name} Company Information`,
    url: "/contact",
    text: joinSegments(segments),
  };
}

export function buildAboutDocument(): KnowledgeDocument {
  const aboutSummary = `${aboutSectionContent.summaryPrefix} ${aboutSectionContent.summaryCity}${aboutSectionContent.summaryBody}`;
  const segments = [
    ...collectTextSegments(aboutPageContent),
    ensureSentenceEnding(aboutSectionContent.eyebrow),
    ensureSentenceEnding(
      `${aboutSectionContent.headingLine1} ${aboutSectionContent.headingLine2}`
    ),
    ensureSentenceEnding(aboutSummary),
    ...collectTextSegments(aboutSectionContent.points),
    ...collectTextSegments(trustSectionContent),
  ];

  return {
    id: "page:about",
    title: `About ${siteConfig.name}`,
    url: "/about",
    text: joinSegments(segments),
  };
}

export function buildHomeDocument(): KnowledgeDocument {
  const segments = [
    ensureSentenceEnding(heroContent.badge),
    ensureSentenceEnding(
      `${heroContent.headingLine1} ${heroContent.headingHighlight}`
    ),
    ...collectTextSegments(heroContent.description),
    ...collectTextSegments(heroContent.highlights),
    ...collectTextSegments(heroContent.facilities),
    ensureSentenceEnding(productsSectionContent.eyebrow),
    ensureSentenceEnding(
      `${productsSectionContent.headingLine1} ${productsSectionContent.headingHighlight}`
    ),
    ...collectTextSegments(productsSectionContent.description),
    ...collectTextSegments(homepageFaqs),
  ];

  return {
    id: "page:home",
    title: `${siteConfig.name} Overview & FAQs`,
    url: "/",
    text: joinSegments(segments),
  };
}

export function buildKnowledgeBase(): KnowledgeDocument[] {
  return [
    buildCompanyInfoDocument(),
    buildAboutDocument(),
    buildHomeDocument(),
    ...products.map(flattenProductDocument),
    ...servicePages.map(flattenServiceDocument),
  ];
}

export const knowledgeBase: KnowledgeDocument[] = buildKnowledgeBase();
