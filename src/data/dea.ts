export type DeaDiagram = {
  id: string;
  privatePath: string;
  alt: string;
  title: string;
  caption: string;
};

export type DeaFeature = {
  name: string;
  detail: string;
};

export type DeaWiringItem = {
  code: string;
  component: string;
  cableNote: string;
};

export type DeaSpecification = {
  label: string;
  value: string;
};

export const deaData = {
  model: "Italian Motor · Made in Italy",
  title: "DEA Sliding Gate Opener",
  subtitle: "Italian Motor — Made in Italy",
  logo: {
    src: "/dea/dea-logo.png",
    alt: "DEA Made in Italy logo",
  },
  productImage: {
    privatePath: "dea/dea-motor.png",
    alt: "DEA Italian-made 24V DC sliding gate motor unit",
  },
  summary:
    "Italian sliding gate motor made in Italy. This heavy-duty 24V DC sliding gate opener features an IP44-protected cover, transparent control unit box with digital display, all-metal gears, magnetic limit switch, manual release, and a universal 24V control board.",
  highlights: [
    { label: "Origin", value: "Made in Italy" },
    { label: "Motor", value: "Italian 24V DC Motor" },
    { label: "Cover Rating", value: "IP44 Protection" },
    { label: "Gears", value: "All Metal Gears" },
  ],
  diagrams: [
    {
      id: "motor-overview",
      privatePath: "dea/dea-600-dc24-overview.jpg",
      alt: "DEA Italian-made 24V DC sliding gate motor overview diagram showing cover, digital display, magnetic limit switch, manual release, 24V DC motor, all-metal gears, and battery kit",
      title: "Sliding Gate Motor Overview",
      caption:
        "Component layout of the DEA Italian-made 24V sliding gate operator including IP44 cover, transparent control box, magnetic limit switch, manual release, and all-metal gearing.",
    },
    {
      id: "control-board",
      privatePath: "dea/dea-control-board-overview.jpg",
      alt: "DEA 24V universal control board overview diagram showing digital display, power inputs, motor connections, and terminal blocks",
      title: "Universal 24V Control Board Overview",
      caption:
        "Universal control board supporting 1 or 2 24V motors, 6 inputs / 5 outputs, and up to 100 remote controls.",
    },
    {
      id: "wiring-example",
      privatePath: "dea/dea-wiring-example.png",
      alt: "DEA sliding gate wiring example diagram showing column photocells, operator, safety edge, flashing light, keyswitch, and junction box cable layout",
      title: "Site Wiring Example",
      caption:
        "Typical installation wiring layout linking operator (B), junction box (G), photocells (A, C), safety edge (D), flashing light (E), and keyswitch / digikey (F).",
    },
    {
      id: "dimensions",
      privatePath: "dea/dea-dimensions.jpg",
      alt: "DEA electric sliding gate motor dimensions diagram showing 340 mm height, 261 mm width, 198 mm depth, 261 x 149 mm mounting plate, and 450 x 350 x 200 mm foundation",
      title: "Dimensions & Foundation Layout",
      caption:
        "Unit dimensions (340 mm H × 261 mm W × 198 mm D), base plate mounting centers, and 450 × 350 × 200 mm concrete foundation dimensions.",
    },
  ] satisfies DeaDiagram[],
  specificationsMeta: {
    title: "Technical Specifications",
    caption:
      "Electrical, mechanical, duty cycle, speed (10 m/min), operating temperature (-20 to 50 °C), and IP44 protection specifications.",
  },
  motorFeatures: [
    { name: "New Strong Cover", detail: "IP44 protection enclosure" },
    { name: "Digital Display", detail: "Built-in status & setup display" },
    {
      name: "Additional Protection",
      detail: "Transparent control unit box",
    },
    {
      name: "Magnetic Limit Switch",
      detail: "Magnetic open/close limit detection",
    },
    {
      name: "Manual Release",
      detail: "Front-accessible manual override",
    },
    { name: "All Metal Gears", detail: "Designed for reliable transmission" },
    {
      name: "Slotted Fixing Holes",
      detail: "Greater mounting adjustment during installation",
    },
    { name: "24V DC Motor", detail: "24V drive operator" },
    { name: "Battery Kit", detail: "Optional backup power support" },
    { name: "Optional LED Kit", detail: "Optional indicator light design" },
  ] satisfies DeaFeature[],
  controlBoardSpecs: [
    "Universal control board for managing 1 or 2 motors in 24V",
    "6 inputs and 5 outputs",
    "Supports up to 100 remote controls",
  ],
  controlBoardCallouts: [
    {
      name: "Plug-In Module Inputs",
      detail: "Expansion module header",
    },
    {
      name: "Antenna",
      detail: "External antenna connection",
    },
    {
      name: "Digital Display",
      detail: "4-digit status readout",
    },
    {
      name: "Commands & Safeties Terminal Blocks",
      detail: "Dedicated terminal strips for commands and safety inputs",
    },
    {
      name: "24V Output for Open Gate Fix",
      detail:
        "Warning light, flashing or courtesy light, electric locks, or magnetic lock power supply",
    },
    {
      name: "Motor Connections",
      detail: "Terminals for 1 or 2 gate opener motors",
    },
    {
      name: "Power Supply Inputs",
      detail: "Transformer power supply and battery power supply inputs",
    },
    {
      name: "24V Power Supply Output",
      detail: "Power output for auxiliary devices",
    },
  ] satisfies DeaFeature[],
  wiringLegend: [
    {
      code: "A",
      component: "Column with photocell",
      cableNote: "4x0,5 mm² / 2x0,5 mm²",
    },
    { code: "B", component: "Operator", cableNote: "Gate motor unit" },
    { code: "C", component: "Photocells", cableNote: "2x0,5 mm² / 4x0,5 mm²" },
    { code: "D", component: "Safety edge", cableNote: "2x0,5 mm²" },
    { code: "E", component: "Flashing light", cableNote: "2x0,5 mm² - RG58" },
    { code: "F", component: "Keyswitch / Digikey", cableNote: "3x1,5 mm²" },
    { code: "G", component: "Junction box", cableNote: "Distribution point" },
  ] satisfies DeaWiringItem[],
  dimensionsSummary: [
    { label: "Unit Dimensions (W × D × H)", value: "261 × 198 × 340 mm" },
    { label: "Mounting Base Plate", value: "261 × 149 mm (Ø13 mm holes)" },
    {
      label: "Foundation Pad",
      value: "450 × 350 × 200 mm (min. 60 mm conduit)",
    },
  ],
  specifications: [
    { label: "Motor power supply (V)", value: "230 - 240 V ~ (50/60 Hz)" },
    { label: "Motor power supply voltage (V)", value: "24 V" },
    { label: "Maximum Power (W)", value: "80" },
    { label: "Max thrust (N)", value: "210" },
    { label: "Duty cycle (cycles/hour) — Gate L=5 metres", value: "22" },
    { label: "N. max cycles in 24h. — Gate L=5 metres", value: "60" },
    { label: "Leaf max weight (kg)", value: "600" },
    { label: "Operating temperature (°C)", value: "-20÷50 °C" },
    { label: "Speed (m/min)", value: "10" },
    { label: "Standard pinion", value: "Z=16 (m=4mm)" },
    { label: "Weight with packing (Kg)", value: "12" },
    { label: "Sound pressure (dBA)", value: "< 70" },
    { label: "Protection level", value: "IP44" },
  ] satisfies DeaSpecification[],
} as const;
