export type DealerStatus = "authorized" | "exclusive-nepal" | "reseller";

export type BrandModel = {
  name: string;
  category: string;
  summary: string;
  specs?: string[];
  image?: string;
  href: string;
};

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
  models?: BrandModel[];
};

export const brands: Brand[] = [
  {
    slug: "dea",
    name: "DEA",
    country: "Made in Italy",
    description:
      "Italian-made sliding gate operators and 24V control electronics supplied through Greenstar Suppliers for residential, commercial, and industrial sites across Nepal.",
    logo: "/dea/dea-logo.png",
    logoAllowed: true,
    dealerStatus: "reseller",
    brochureRedistributable: false,
    models: [
      {
        name: "DEA Sliding Gate Opener (24V DC)",
        category: "Sliding Gate Automation",
        summary:
          "Italian 24V DC motor operator with IP44 protective housing, transparent control unit box with 4-digit digital display, all-metal gears, magnetic limit switches, manual release, and universal 24V control board.",
        specs: [
          "24 V DC Motor",
          "IP44 Protection",
          "261 × 198 × 340 mm",
          "All-Metal Gears",
        ],
        href: "/dea",
      },
    ],
  },
  {
    slug: "ditec",
    name: "Ditec",
    country: "Italy",
    description:
      "Entrance and gate automation systems (ASSA ABLOY Ditec) supplied through Greenstar Suppliers for residential, commercial, and industrial sites across Nepal.",
    officialUrl: "https://www.ditecautomations.com",
    logo: "/brands/ditec-logo.png",
    logoAllowed: true,
    dealerStatus: "reseller",
    brochureRedistributable: false,
    models: [
      {
        name: "Ditec NeoS & NeoS+",
        category: "Sliding Gate Automation",
        summary:
          "Electromechanical 24 V DC sliding gate operators (NeoS 300, 400, 600, and NeoS+ 1000) with virtual encoder management, obstacle detection, and up to 25 cm/s speed for residential and commercial entrances up to 1,000 kg.",
        specs: [
          "Up to 1,000 kg",
          "24 V DC Encoder",
          "Up to 20 m opening",
          "IP24D",
        ],
        image: "/brands/ditec-motor.png",
        href: "/products/automatic-sliding-gate",
      },
      {
        name: "Ditec Cross",
        category: "Heavy-Duty Sliding Gate",
        summary:
          "Industrial sliding gate operators (Cross 18–19 up to 1,800 kg; Cross 30 / 30E up to 3,000 kg with three-phase option) built for continuous commercial transit and up to 3,000 N thrust.",
        specs: [
          "Up to 3,000 kg",
          "IP45 Housing",
          "Max 3,000 N Thrust",
          "Limit Switches",
        ],
        image: "/brands/ditec-motor.png",
        href: "/products/automatic-sliding-gate",
      },
      {
        name: "Ditec PWR",
        category: "Swing Gate Actuators",
        summary:
          "24 V DC linear piston swing gate operators (PWR 25, PWR 35, PWR 50) supporting single leaves from 2.5 m (400 kg) up to 5.0 m (800 kg) with virtual encoder safety and <1 W standby draw.",
        specs: ["2.5–5.0 m wing", "Up to 800 kg", "24 V DC", "Solar kit ready"],
        image: "/Swing Gate.jpg",
        href: "/products/automatic-swing-gate",
      },
      {
        name: "Ditec Cubic",
        category: "Underground Swing Gate",
        summary:
          "Concealed underground swing gate operators (Cubic 6 / 6H / 6HV) housed in IP67 cataphoresis or stainless foundation boxes for leaves up to 4 m / 800 kg and up to 180° opening.",
        specs: [
          "Up to 800 kg",
          "IP67 Underground Box",
          "110°–180° Opening",
          "230 V / 24 V",
        ],
        image: "/Swing Gate.jpg",
        href: "/products/automatic-swing-gate",
      },
      {
        name: "Ditec Qik",
        category: "Automatic Boom Barriers",
        summary:
          "High-frequency road and parking barriers (Qik 4E, Qik 7EH/60EH/70EH, Qik 80EH) covering passage widths from 3.5 m up to 7.6 m, tested for 1,000,000 cycles with LED arm visibility.",
        specs: [
          "3.5 m – 7.6 m",
          "1,000,000 cycles",
          "24 V DC / 230 V",
          "LED signaling",
        ],
        image: "/brands/ditec-boom-barrier.png",
        href: "/products/automatic-boom-barriers",
      },
      {
        name: "Ditec DAS107PLUS",
        category: "Automatic Glass Doors",
        summary:
          "Commercial sliding glass door operator supporting up to 120 kg single leaf or 160 kg bi-parting double leaves, powered by a 24 V DC Dunkermotoren drive inside a slim 120 mm header.",
        specs: [
          "120–160 kg doors",
          "120 mm Header",
          "1M cycles tested",
          "100–240 V AC",
        ],
        image: "/Automatic Glass Doors.jpg",
        href: "/products/automatic-glass-doors",
      },
    ],
  },
  {
    slug: "omkar",
    name: "Omkar",
    description:
      "Gate automation motors, high-torque rolling shutter drives, and parking boom barriers (Omkar / Omker lineup) supplied through Greenstar Suppliers across Nepal.",
    officialUrl: "https://www.omker.com",
    logoAllowed: false,
    dealerStatus: "reseller",
    brochureRedistributable: false,
    models: [
      {
        name: "Omkar Sliding Gate Motors",
        category: "Sliding Gate Automation",
        summary:
          "AC single-phase (800 kg, 1,200 kg, 1,600 kg) and heavy-duty industrial 200 Series (up to 5,000 kg) operators with rack-and-pinion or chain drive, soft start/stop, obstacle detection, and manual clutch release.",
        specs: [
          "800–5,000 kg",
          "370 W – 1,200 W",
          "18–65 Nm Torque",
          "IP44 Protection",
        ],
        image: "/brands/omkar-sliding-motor.jpg",
        href: "/products/automatic-sliding-gate",
      },
      {
        name: "Omkar Rolling Shutter Motors",
        category: "Rolling Shutter Automation",
        summary:
          "High-torque side and center shutter motors engineered for commercial storefronts, warehouses, and garages featuring precision limit switches and manual override chain operation during power outages.",
        specs: [
          "Side / Center Drive",
          "High-Torque Gearbox",
          "Manual Chain Override",
          "Limit Switches",
        ],
        image: "/brands/omkar-rolling-shutter-motor.jpg",
        href: "/products/automatic-rolling-shutters",
      },
      {
        name: "Omkar Automatic Boom Barriers",
        category: "Boom Barrier Automation",
        summary:
          "Continuous-duty parking and traffic control barrier gates supporting 4 m–6 m booms with 0.9 s–4 s opening speed, anti-collision sensing, and RFID / LPR / loop detector connectivity.",
        specs: [
          "0.9 s – 4 s Speed",
          "4 m – 6 m Boom",
          "370 W Motor",
          "RFID / Loop Ready",
        ],
        image: "/boom Barrier.jpg",
        href: "/products/automatic-boom-barriers",
      },
      {
        name: "Omkar Swing Gate Operators",
        category: "Swing Gate Automation",
        summary:
          "Residential and commercial single or double-leaf swing gate operators with photocell safety beam integration and manual release keys for power failures.",
        specs: [
          "Single / Double Leaf",
          "Manual Key Release",
          "Photocell Ready",
        ],
        image: "/Swing Gate.jpg",
        href: "/products/automatic-swing-gate",
      },
    ],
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
