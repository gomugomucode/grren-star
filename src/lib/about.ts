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
  badge: "How We Work",
  heading: "Practical Supply & Support Across Nepal",
  description:
    "From choosing a compatible system to post-purchase support, we focus on straightforward product guidance and dependable delivery.",
  trustPoints: [
    {
      iconKey: "badgeCheck" as const,
      title: "Application Guidance",
      description:
        "We help you select motors, barriers, shutters, and sensors matched to your gate dimensions and site requirements.",
      highlights: [
        "Residential and commercial options",
        "New or existing entrances",
        "Accessory and control pairing",
      ],
    },
    {
      iconKey: "truck" as const,
      title: "Nationwide Delivery",
      description:
        "Based in Butwal, we supply entrance and home automation systems for projects across Nepal.",
      highlights: [
        "Supplied from Butwal",
        "Delivery across Nepal",
        "Direct Call or WhatsApp ordering",
      ],
    },
    {
      iconKey: "headphones" as const,
      title: "Technical Support",
      description:
        "Our team provides pre-sales product selection guidance, wiring advice, and post-purchase troubleshooting.",
      highlights: [
        "Pre-sales consultation",
        "Wiring and configuration guidance",
        "Installation support coordination",
      ],
    },
    {
      iconKey: "shieldCheck" as const,
      title: "Flexible System Control",
      description:
        "Systems can be configured with remotes, push buttons, keypads, RFID readers, and safety sensors depending on your setup.",
      highlights: [
        "Remote and push-button control",
        "Safety photocell integration",
        "Manual override options",
      ],
    },
  ],
};
