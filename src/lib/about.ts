import { siteConfig } from "@/lib/site-config";

export const aboutPageContent = {
  title: "Our Story",
  subtitle:
    "Delivering precision, durability, and a seamless client experience across Nepal since our inception.",
  metaDescription:
    "Learn about our mission to provide the best automation solutions in Nepal.",
};

export const aboutSectionContent = {
  eyebrow: "The Greenstar Edge",
  headingLine1: "Straightforward advice.",
  headingLine2: "Dependable products.",
  summaryPrefix: "Based in",
  summaryCity: siteConfig.address.city,
  summaryBody:
    ", we supply entrance and home automation for residential, commercial, and industrial projects across Nepal. Our focus is on precision, durability, and a seamless client experience from inquiry to installation.",
  points: [
    "Help choosing the right system",
    "Support before and after purchase",
    "Solutions for new and existing sites",
    "Delivery throughout Nepal",
  ],
};

export const trustSectionContent = {
  badge: "Why Choose Us",
  heading: "The Standard Engineers and Procurement Teams Trust",
  description:
    "From component specification to delivery and after-sales support, we maintain the quality and reliability that industrial operations require.",
  trustPoints: [
    {
      iconKey: "badgeCheck" as const,
      title: "Certified Components",
      description:
        "Every product in our catalog meets IEC, CE, UL, and RoHS standards. We only stock from verified manufacturers and authorized distributors.",
      highlights: ["IEC 61131-3 compliant", "CE & UL certified", "RoHS compliant"],
    },
    {
      iconKey: "truck" as const,
      title: "Reliable Supply Chain",
      description:
        "Direct partnerships with tier-1 automation manufacturers ensure product authenticity, competitive pricing, and no counterfeit risk.",
      highlights: ["Authorized distributor", "Original packaging", "Short lead times"],
    },
    {
      iconKey: "headphones" as const,
      title: "Technical Support",
      description:
        "Our team of certified automation engineers provides pre-sales specification support, wiring diagrams, and post-installation troubleshooting.",
      highlights: ["Free pre-sales consultation", "Wiring & config support", "On-site commissioning"],
    },
    {
      iconKey: "shieldCheck" as const,
      title: "Industrial-Grade Quality",
      description:
        "Products are tested for industrial environments: wide temperature ranges, vibration resistance, IP65–IP68 ratings, and EMC shielding.",
      highlights: ["IP65–IP68 rated", "Wide temp range", "EMC shielded"],
    },
  ],
  certifications: [
    "ISO 9001:2015",
    "CE Marking",
    "UL Listed",
    "RoHS II",
    "ATEX Certified",
    "IECEx",
  ],
  metrics: [
    { value: "98.5%", label: "On-time delivery rate" },
    { value: "< 24hr", label: "Technical query response" },
    { value: "12 months", label: "Standard warranty" },
    { value: "0.02%", label: "Product defect rate" },
  ],
};
