export type Zone = "entrance" | "doors" | "safety" | "home";

export type ZoneFilter = "all" | Zone;

export type Hotspot = {
  id: number;
  zone: Zone;
  title: string;
  desc: string;
  slug: string;
  how: string;
  z: number;
  x: number;
  y: number;
};

export const ZONES: readonly { id: ZoneFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "entrance", label: "Entrance and access" },
  { id: "doors", label: "Doors and shutters" },
  { id: "safety", label: "Safety and security" },
  { id: "home", label: "Home comfort" },
];

export const HOTSPOTS: Hotspot[] = [
  {
    id: 1,
    zone: "entrance",
    title: "Boom Barriers",
    desc: "Automated boom barriers control vehicle access at entry and exit points with fast, reliable operation.",
    slug: "automatic-boom-barriers",
    how: "A motor lifts the arm when access is granted; it lowers automatically after the vehicle passes through.",
    z: 2.6,
    x: 55.1,
    y: 69.3,
  },
  {
    id: 2,
    zone: "entrance",
    title: "Sliding Gate",
    desc: "Motorized sliding gates secure wide openings with smooth, quiet and reliable operation.",
    slug: "automatic-sliding-gate",
    how: "A gear motor drives the gate panel along a track; safety edges reverse it on contact.",
    z: 2.4,
    x: 65.5,
    y: 73.0,
  },
  {
    id: 3,
    zone: "entrance",
    title: "Swing Gate",
    desc: "Elegant swing gates for residential and commercial entrances, available in single or double leaf.",
    slug: "automatic-swing-gate",
    how: "An underground or articulated arm operator swings the leaf open and closed on a timed cycle.",
    z: 2.6,
    x: 35.5,
    y: 64.5,
  },
  {
    id: 4,
    zone: "entrance",
    title: "Access Control",
    desc: "Keypad and card-based access control ensures only authorized entries are granted.",
    slug: "access-control",
    how: "Credentials are verified at the keypad; the controller releases the gate or door on a valid match.",
    z: 3.4,
    x: 58.9,
    y: 77.9,
  },
  {
    id: 5,
    zone: "doors",
    title: "Rolling Shutters",
    desc: "Steel rolling shutters protect warehouse and storefront openings against intrusion and weather.",
    slug: "automatic-rolling-shutters",
    how: "A tubular motor rolls the curtain slats into a compact housing above the opening.",
    z: 2.6,
    x: 72.3,
    y: 53.9,
  },
  {
    id: 6,
    zone: "doors",
    title: "Glass Doors",
    desc: "Automatic sliding glass doors provide clean, hands-free building entrances.",
    slug: "automatic-glass-doors",
    how: "Motion sensors detect approach; the leaves slide apart and close after a timed interval.",
    z: 2.8,
    x: 57.9,
    y: 53.0,
  },
  {
    id: 7,
    zone: "doors",
    title: "Garage Doors",
    desc: "Sectional garage doors with motorized operation, insulation and safety auto-reverse.",
    slug: "automatic-garage-doors",
    how: "The door sections travel up along tracks under the ceiling; the motor reverses on obstruction.",
    z: 2.8,
    x: 34.1,
    y: 50.0,
  },
  {
    id: 8,
    zone: "safety",
    title: "Security Systems",
    desc: "CCTV surveillance with PTZ cameras for round-the-clock site monitoring and recording.",
    slug: "security-systems",
    how: "Cameras stream to a network recorder; pan-tilt-zoom lets operators track activity live.",
    z: 3.2,
    x: 55.3,
    y: 66.9,
  },
  {
    id: 9,
    zone: "safety",
    title: "Burglar Alarm",
    desc: "Wireless burglar alarms with door/window sensors and motion detection for complete coverage.",
    slug: "burglar-alarm-systems",
    how: "Sensors trigger the panel; the siren sounds and push alerts are sent to the monitoring center.",
    z: 3.4,
    x: 57.3,
    y: 31.5,
  },
  {
    id: 10,
    zone: "safety",
    title: "Fire Balls",
    desc: "Automatic fire suppression balls for enclosed spaces, activating on direct flame contact.",
    slug: "fire-balls",
    how: "The ball bursts on contact with flame, dispersing dry chemical powder to extinguish the fire.",
    z: 3.2,
    x: 57.8,
    y: 51.6,
  },
  {
    id: 11,
    zone: "home",
    title: "Motorized Curtains",
    desc: "Motorized curtain tracks for windows and large openings, with timed and sensor schedules.",
    slug: "motorized-curtains",
    how: "A quiet motor draws the curtains open or closed on a timed or light-sensor-triggered schedule.",
    z: 3.0,
    x: 50.8,
    y: 25.0,
  },
  {
    id: 12,
    zone: "home",
    title: "Centralized Vacuum",
    desc: "Built-in central vacuum systems with in-wall inlets for powerful, quiet whole-home cleaning.",
    slug: "centralized-vacuum",
    how: "A remote power unit provides suction; connecting a hose at any inlet activates the system.",
    z: 3.4,
    x: 36.5,
    y: 27.6,
  },
];
