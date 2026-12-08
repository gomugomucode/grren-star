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

export type KnowledgeSection = {
  heading: string;
  items: string[];
};

export type KnowledgeDocument = {
  id: string;
  title: string;
  url: string;
  overview: string;
  sections: KnowledgeSection[];
  text: string;
};

function ensureSentenceEnding(segment: string): string {
  const trimmed = segment.replace(/\s+/g, " ").trim();
  if (!trimmed) return "";
  return /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`;
}

function cleanItems(items: readonly string[] | undefined): string[] {
  if (!items) return [];
  return items
    .map((item) => item.replace(/\s+/g, " ").trim())
    .filter((item) => item.length > 0);
}

function buildFlatText(overview: string, sections: KnowledgeSection[]): string {
  const parts: string[] = [];
  if (overview.trim()) {
    parts.push(ensureSentenceEnding(overview));
  }
  for (const section of sections) {
    if (section.items.length === 0) continue;
    parts.push(`${section.heading}:`);
    for (const item of section.items) {
      parts.push(ensureSentenceEnding(item));
    }
  }
  return parts.join(" ").replace(/\s+/g, " ").trim();
}

export function flattenProductDocument(product: Product): KnowledgeDocument {
  const overviewParts = [
    ensureSentenceEnding(product.description),
    ensureSentenceEnding(product.details),
    ...(product.howItWorks ? [ensureSentenceEnding(product.howItWorks)] : []),
  ].filter(Boolean);
  const overview = overviewParts.join(" ");

  const sections: KnowledgeSection[] = [];

  if (product.components && product.components.length > 0) {
    sections.push({
      heading: "Key components",
      items: product.components.map(
        (component) => `${component.name}: ${ensureSentenceEnding(component.function)}`
      ),
    });
  }

  if (product.specs && product.specs.length > 0) {
    sections.push({
      heading: "Specifications",
      items: product.specs.map((spec) => `${spec.label}: ${spec.value}`),
    });
  }

  const howToUse = cleanItems(product.howToUse);
  if (howToUse.length > 0) {
    sections.push({ heading: "How to use", items: howToUse });
  }

  const whyUse = cleanItems(product.whyUse);
  if (whyUse.length > 0) {
    sections.push({ heading: "Why use it", items: whyUse });
  }

  const installation = cleanItems(product.installation);
  if (installation.length > 0) {
    sections.push({ heading: "Installation", items: installation });
  }

  if (product.faq && product.faq.length > 0) {
    const faqItems = product.faq
      .map(
        (entry) =>
          `${ensureSentenceEnding(entry.question)} ${ensureSentenceEnding(entry.answer)}`
      )
      .filter((item) => item.trim().length > 0);
    if (faqItems.length > 0) {
      sections.push({ heading: "FAQ", items: faqItems });
    }
  }

  return {
    id: `product:${product.slug}`,
    title: product.title,
    url: `/products/${product.slug}`,
    overview,
    sections,
    text: buildFlatText(overview, sections),
  };
}

export function flattenServiceDocument(
  service: (typeof servicePages)[number]
): KnowledgeDocument {
  const overviewParts = [
    ensureSentenceEnding(service.description),
    ensureSentenceEnding(service.pageDescription),
  ].filter(Boolean);
  const overview = overviewParts.join(" ");

  const sections: KnowledgeSection[] = [];

  const highlights = cleanItems(service.highlights);
  if (highlights.length > 0) {
    sections.push({ heading: "Highlights", items: highlights });
  }

  if (service.faq && service.faq.length > 0) {
    const faqItems = service.faq
      .map(
        (entry) =>
          `${ensureSentenceEnding(entry.question)} ${ensureSentenceEnding(entry.answer)}`
      )
      .filter((item) => item.trim().length > 0);
    if (faqItems.length > 0) {
      sections.push({ heading: "FAQ", items: faqItems });
    }
  }

  return {
    id: `service:${service.slug}`,
    title: service.title,
    url: `/services/${service.slug}`,
    overview,
    sections,
    text: buildFlatText(overview, sections),
  };
}

export function buildCompanyInfoDocument(): KnowledgeDocument {
  const { company } = siteConfig;
  const overview = `${ensureSentenceEnding(`${siteConfig.name} (${siteConfig.tagline})`)} ${ensureSentenceEnding(siteConfig.description)}`;
  const companyItems = [
    ...(company.legalName ? [`Legal name: ${company.legalName}.`] : []),
    ...(company.foundedYear ? [`Founded: ${company.foundedYear}.`] : []),
    `Location and address: ${company.address || `${siteConfig.address.full}, ${siteConfig.address.region}, ${siteConfig.address.country}`}.`,
    ...(company.panNumber && company.showPanPublicly
      ? [`PAN / Registration: ${company.panNumber}.`]
      : []),
    ...(company.warrantyText ? [`Warranty: ${company.warrantyText}`] : []),
    `Service coverage: ${siteConfig.coverage}.`,
    `Email: ${siteConfig.email}.`,
    `Phone: ${siteConfig.phoneDisplay}.`,
  ];

  const sections: KnowledgeSection[] = [
    {
      heading: "Company Details",
      items: companyItems,
    },
  ];

  return {
    id: "company-info",
    title: `${siteConfig.name} Company Information`,
    url: "/contact",
    overview,
    sections,
    text: buildFlatText(overview, sections),
  };
}

export function buildAboutDocument(): KnowledgeDocument {
  const aboutSummary = `${aboutSectionContent.summaryPrefix} ${aboutSectionContent.summaryCity}${aboutSectionContent.summaryBody}`;
  const overview = [
    ensureSentenceEnding(aboutPageContent.title),
    ensureSentenceEnding(aboutPageContent.subtitle),
    ensureSentenceEnding(aboutSummary),
  ]
    .filter(Boolean)
    .join(" ");

  const sections: KnowledgeSection[] = [
    {
      heading: `${aboutSectionContent.headingLine1} ${aboutSectionContent.headingLine2}`,
      items: [...aboutSectionContent.points],
    },
    {
      heading: trustSectionContent.heading,
      items: [
        trustSectionContent.description,
        ...trustSectionContent.trustPoints.map(
          (point) =>
            `${ensureSentenceEnding(point.title)} ${ensureSentenceEnding(point.description)} ${point.highlights.join(", ")}.`
        ),
      ],
    },
  ];

  return {
    id: "page:about",
    title: `About ${siteConfig.name}`,
    url: "/about",
    overview,
    sections,
    text: buildFlatText(overview, sections),
  };
}

export function buildHomeDocument(): KnowledgeDocument {
  const overview = [
    ensureSentenceEnding(`${heroContent.headingLine1} ${heroContent.headingHighlight}`),
    ensureSentenceEnding(heroContent.description),
    ensureSentenceEnding(productsSectionContent.description),
  ]
    .filter(Boolean)
    .join(" ");

  const sections: KnowledgeSection[] = [
    {
      heading: "Highlights & Automation Systems",
      items: [
        ...heroContent.highlights,
        ...heroContent.facilities.map(
          (f) => `${ensureSentenceEnding(f.title)} ${ensureSentenceEnding(f.description)}`
        ),
      ],
    },
    {
      heading: "FAQ",
      items: homepageFaqs.map(
        (faq) => `${ensureSentenceEnding(faq.question)} ${ensureSentenceEnding(faq.answer)}`
      ),
    },
  ];

  return {
    id: "page:home",
    title: `${siteConfig.name} Overview & FAQs`,
    url: "/",
    overview,
    sections,
    text: buildFlatText(overview, sections),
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
