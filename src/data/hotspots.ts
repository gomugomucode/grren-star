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
    title: "Automatic Boom Barriers",
    desc: "Vehicle access control for parking and commercial entrances.",
    slug: "automatic-boom-barriers",
    how: "A vehicle arrives, the keypad or remote triggers the motor, and the arm lifts. Once the vehicle has passed, it lowers again.",
    z: 2.6,
    x: 59.0,
    y: 63.26,
  },
  {
    id: 2,
    zone: "entrance",
    title: "Automatic Sliding Gate",
    desc: "Smooth, secure operation for residential and industrial gates.",
    slug: "automatic-sliding-gate",
    how: "A motor slides the gate panel sideways along the wall to open, then back across the entrance to close.",
    z: 2.4,
    x: 65.75,
    y: 69.8,
  },
  {
    id: 3,
    zone: "entrance",
    title: "Automatic Swing Gate",
    desc: "Remote, WiFi, and push-button options for new or existing gates.",
    slug: "automatic-swing-gate",
    how: "A motor arm swings the leaf open on its hinge so a vehicle can pass, then closes it again.",
    z: 2.6,
    x: 35.25,
    y: 58.8,
  },
  {
    id: 4,
    zone: "entrance",
    title: "Access Control",
    desc: "RFID, remote, sensor, and push-button entry systems.",
    slug: "access-control",
    how: "A keypad, RFID card or remote sends the signal. The light turns green and the gate and barrier open.",
    z: 3.6,
    x: 58.5,
    y: 74.38,
  },
  {
    id: 5,
    zone: "doors",
    title: "Automatic Rolling Shutters",
    desc: "Durable motorized shutters for shops, garages, and warehouses.",
    slug: "automatic-rolling-shutters",
    how: "A motor winds the slats into a roll above the opening to lift the shutter. Reversing the motor lowers it.",
    z: 2.6,
    x: 72.25,
    y: 47.27,
  },
  {
    id: 6,
    zone: "doors",
    title: "Automatic Glass Doors",
    desc: "Sensor-operated doors for retail, offices, and public spaces.",
    slug: "automatic-glass-doors",
    how: "A sensor detects someone approaching and the two glass leaves slide apart, then close behind them.",
    z: 2.8,
    x: 60.5,
    y: 49.02,
  },
  {
    id: 7,
    zone: "doors",
    title: "Automatic Garage Doors",
    desc: "Quiet, dependable garage access with remote control.",
    slug: "automatic-garage-doors",
    how: "A remote or wall switch starts the motor and the door lifts up and overhead. Reversing closes it.",
    z: 2.8,
    x: 34.0,
    y: 42.88,
  },
  {
    id: 8,
    zone: "safety",
    title: "Security Systems",
    desc: "CCTV, alarms, and monitoring for homes and businesses.",
    slug: "security-systems",
    how: "The camera sweeps across the area and sends the picture to a recorder or phone for monitoring.",
    z: 3.4,
    x: 55.0,
    y: 63.65,
  },
  {
    id: 9,
    zone: "safety",
    title: "Burglar Alarm Systems",
    desc: "Early warning systems for intrusion and property protection.",
    slug: "burglar-alarm-systems",
    how: "The sensor watches a door or window. When it detects an intrusion it flashes and triggers the alarm.",
    z: 3.6,
    x: 57.25,
    y: 28.55,
  },
  {
    id: 10,
    zone: "safety",
    title: "Fire Balls",
    desc: "Fast-activating fire suppression for added protection.",
    slug: "fire-balls",
    how: "When a fire reaches it, the ball activates and releases extinguishing powder over the flames.",
    z: 3.4,
    x: 57.25,
    y: 45.77,
  },
  {
    id: 11,
    zone: "home",
    title: "Motorized Curtains",
    desc: "Convenient control for blackout, sheer, and theater curtains.",
    slug: "motorized-curtains",
    how: "A motor in the rail pulls the curtains open or closed from a remote, app or schedule.",
    z: 3.0,
    x: 50.75,
    y: 20.35,
  },
  {
    id: 12,
    zone: "home",
    title: "Centralized Vacuum",
    desc: "Built-in cleaning systems for homes and commercial buildings.",
    slug: "centralized-vacuum",
    how: "Open the inlet, plug in a hose, and the central unit draws dust through pipes in the walls.",
    z: 3.8,
    x: 36.5,
    y: 26.55,
  },
];
