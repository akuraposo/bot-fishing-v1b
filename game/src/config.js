// ABYSSAL ANGLER — expedition tuning: depth zones, species, gear, and the
// five-day specimen-value target. Everything the other modules read lives here.

export const VIEW = { width: 1280, height: 720 };
export const SURFACE_Y = 118;          // waterline, pixels from the top
export const SEABED_Y = 688;           // bottom of the water column
export const MAX_DEPTH_M = 2000;       // metres at the seabed
export const EXPEDITION_DAYS = 5;
export const TARGET_VALUE = 3000;      // credits of specimens to win
export const CASTS_PER_DAY = 8;        // drops before the light fails

// The water column is three readable bands. Deeper means darker, slower to
// reach, stronger fish, and far better specimen value — the core trade-off.
export const ZONES = [
  {
    id: 'sunlit', name: 'SUNLIT SHELF', depthLabel: '0–200 m',
    topM: 0, bottomM: 200, key: '1',
    topColor: '#1b7fa8', bottomColor: '#0d5a84',
    blurb: 'Fast, easy, small money',
  },
  {
    id: 'thermocline', name: 'THERMOCLINE', depthLabel: '200–800 m',
    topM: 200, bottomM: 800, key: '2',
    topColor: '#0a4468', bottomColor: '#062c4c',
    blurb: 'Lantern fish, real fights',
  },
  {
    id: 'abyss', name: 'THE ABYSS', depthLabel: '800–2000 m',
    topM: 800, bottomM: 2000, key: '3',
    topColor: '#04182e', bottomColor: '#01060f',
    blurb: 'Glowing predators, huge value',
  },
];

// Original species. `glow` is the bioluminescent accent colour (null = none),
// `power` drives surge strength in the fight, `value` is credits per kilo-ish.
export const SPECIES = [
  { id: 'sardine', name: 'Glass Sardine', zone: 'sunlit', size: 0.55, power: 0.35,
    value: 26, body: '#bfe6f2', belly: '#eaf9ff', fin: '#5fb6d9', glow: null, teeth: false },
  { id: 'jack', name: 'Sailfin Jack', zone: 'sunlit', size: 0.95, power: 0.6,
    value: 58, body: '#2e8fb8', belly: '#cfeef7', fin: '#f2b04e', glow: null, teeth: false },
  { id: 'lantern', name: 'Ember Lanternfish', zone: 'thermocline', size: 0.8, power: 0.75,
    value: 118, body: '#31517d', belly: '#7d9cc4', fin: '#1d3352', glow: '#ffb84e', teeth: false },
  { id: 'ribbon', name: 'Sable Ribbonfish', zone: 'thermocline', size: 1.5, power: 0.95,
    value: 176, body: '#4a3a72', belly: '#9a86c9', fin: '#e35d8f', glow: '#ff7ab0', teeth: true },
  { id: 'gloomfin', name: 'Gloomfin Angler', zone: 'abyss', size: 1.45, power: 1.25,
    value: 320, body: '#1c2b3a', belly: '#3d5a70', fin: '#0e1a26', glow: '#4ef2d8', teeth: true },
  { id: 'viper', name: 'Crystal Viperfish', zone: 'abyss', size: 1.15, power: 1.45,
    value: 410, body: '#5a6e8c', belly: '#c7d6ea', fin: '#2c3e57', glow: '#8fd0ff', teeth: true },
  { id: 'leviathan', name: 'Aurora Leviathan', zone: 'abyss', size: 2.5, power: 1.9,
    value: 950, body: '#123a4a', belly: '#2e7d8c', fin: '#0a2430', glow: '#b6ff5e', teeth: true, rare: true },
];

// Gear bought between days with specimen credits. Each track changes how a
// drop plays, not just a number: winch reels faster, lure attracts from
// further and glows brighter, sonar reveals species, line survives tension.
export const UPGRADES = [
  { id: 'winch', name: 'WINCH', icon: '◎', maxLevel: 3, costs: [120, 260, 480],
    blurb: 'Reel +30% speed / level' },
  { id: 'lure', name: 'GLOW LURE', icon: '✦', maxLevel: 3, costs: [100, 220, 420],
    blurb: 'Attracts predators further' },
  { id: 'sonar', name: 'SONAR', icon: '◉', maxLevel: 3, costs: [90, 200, 380],
    blurb: 'Reveal size, then species' },
  { id: 'line', name: 'LINE', icon: '≋', maxLevel: 3, costs: [110, 240, 450],
    blurb: 'Survives red tension longer' },
];

// Fight tuning shared by the sim and the HUD's red-zone marker.
export const TENSION_RED = 0.85;
export const STRIKE_WINDOW_S = 0.95;

export function zoneById(id) {
  return ZONES.find((z) => z.id === id) ?? ZONES[0];
}

export function speciesInZone(zoneId) {
  return SPECIES.filter((s) => s.zone === zoneId);
}

// Depth in metres -> y pixel in the compressed water column. The mapping is
// deliberately non-linear (sqrt) so the sunlit band stays readable while the
// abyss still feels vast.
export function depthToY(metres) {
  const t = Math.sqrt(Math.max(0, Math.min(1, metres / MAX_DEPTH_M)));
  return SURFACE_Y + t * (SEABED_Y - SURFACE_Y);
}

export function yToDepth(y) {
  const t = Math.max(0, Math.min(1, (y - SURFACE_Y) / (SEABED_Y - SURFACE_Y)));
  return t * t * MAX_DEPTH_M;
}
