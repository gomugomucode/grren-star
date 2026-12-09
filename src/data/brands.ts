export type DealerStatus = "authorized" | "exclusive-nepal" | "reseller";

export type Brand = {
  slug: string;
  name: string;
  country?: string;
  description: string;
  officialUrl?: string;
  logo?: string;
  logoAllowed: boolean;
  dealerStatus: DealerStatus;
  dealerSince?: number;
  territoryNote?: string;
  brochureRedistributable: boolean;
};

export const brands: Brand[] = [
  {
    slug: "dea",
    name: "DEA",
    country: "Made in Italy",
    description:
      "Sliding gate operators and control electronics supplied through Greenstar Suppliers for residential, commercial, and industrial sites across Nepal.",
    logo: "/dea/dea-logo.png",
    logoAllowed: true,
    dealerStatus: "reseller",
    brochureRedistributable: false,
  },
  {
    slug: "ditec",
    name: "",
    description:
      "Entrance and gate automation systems supplied through Greenstar Suppliers for residential, commercial, and industrial sites across Nepal.",
    logo: "/brands/ditec-logo.png",
    logoAllowed: true,
    dealerStatus: "reseller",
    brochureRedistributable: false,
  },
  {
    slug: "omkar",
    name: "Omkar",
    description:
      "Automation systems and hardware supplied through Greenstar Suppliers for residential, commercial, and industrial installations across Nepal.",
    logoAllowed: false,
    dealerStatus: "reseller",
    brochureRedistributable: false,
  },
  
];

export function getBrandBySlug(slug: string): Brand | undefined {
  return brands.find((brand) => brand.slug === slug);
}

export function getDealerStatusLabel(status: DealerStatus): string {
  switch (status) {
    case "exclusive-nepal":
      return "Exclusive Nepal Dealer";
    case "authorized":
      return "Authorized Dealer";
    case "reseller":
      return "Reseller";
  }
}
