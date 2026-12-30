/**
 * Where everything in the village stands. One unit is one metre, +Z points south towards the gate.
 * Change positions here; the tests check that every door can still be reached on foot.
 */
export interface Vec2 {
  x: number;
  z: number;
}

export interface Site {
  id: string;
  x: number;
  z: number;
  /** Rotation around Y; 0 looks south (+Z). */
  facing: number;
  /** How far in front of the centre the visitor stands. */
  doorDistance: number;
  halfWidth: number;
  halfDepth: number;
  labelHeight: number;
}

export interface Road {
  points: readonly Vec2[];
  width: number;
  surface: 'dirt' | 'stone';
}

export interface Paddy {
  x: number;
  z: number;
  width: number;
  depth: number;
  ripe: boolean;
}

export type Obstacle =
  | { kind: 'circle'; x: number; z: number; radius: number }
  | { kind: 'box'; x: number; z: number; halfWidth: number; halfDepth: number; facing: number };

type Size = Pick<Site, 'doorDistance' | 'halfWidth' | 'halfDepth' | 'labelHeight'>;

const facingFrom = (x: number, z: number, toX: number, toZ: number) => Math.atan2(toX - x, toZ - z);

function site(id: string, [x, z]: readonly [number, number], [toX, toZ]: readonly [number, number], size: Size): Site {
  return { id, x, z, facing: facingFrom(x, z, toX, toZ), ...size };
}

const TOWER = { doorDistance: 4.4, halfWidth: 3.5, halfDepth: 3.5 };

export const SITES: readonly Site[] = [
  site('summary', [0, -3], [0, 0], { doorDistance: 5.4, halfWidth: 6.4, halfDepth: 3.6, labelHeight: 8 }),
  site('education', [-23, 9], [-10, 9.6], { doorDistance: 8.6, halfWidth: 4.9, halfDepth: 3.1, labelHeight: 6.6 }),
  site('skills', [23, 9], [10, 9.6], { doorDistance: 8, halfWidth: 4.6, halfDepth: 3.1, labelHeight: 6.6 }),
  site('contact', [10.5, 26], [2, 26], { doorDistance: 4.6, halfWidth: 2.3, halfDepth: 2.3, labelHeight: 7 }),
  site('unibiz', [-26, -21], [-26, 0], { ...TOWER, labelHeight: 15 }),
  site('goldeneye', [-11, -24], [-11, 0], { ...TOWER, labelHeight: 15 }),
  site('flynk', [8, -25], [8, 0], { ...TOWER, labelHeight: 17.5 }),
  site('relia', [25, -21], [25, 0], { ...TOWER, labelHeight: 17.5 })
];

const HUT = { doorDistance: 3, halfWidth: 2.6, halfDepth: 2, labelHeight: 0 };

/** Ordinary homes: scenery only. */
export const HUTS: readonly Site[] = [
  site('hut-west', [-24, -6], [-12, -5], HUT),
  site('hut-east', [24, -6], [12, -5], HUT),
  site('hut-gate-west', [-17, 26], [-8, 22], HUT),
  site('hut-far-west', [-32, 21], [-22, 20], HUT),
  site('hut-gate-east', [24, 23], [18, 30], HUT),
  site('hut-far-east', [35, 4], [28, 8], HUT),
  site('hut-edge-west', [-36, -1], [-28, 2], HUT)
];

const points = (...list: readonly (readonly [number, number])[]): Vec2[] => list.map(([x, z]) => ({ x, z }));

export const ROADS: readonly Road[] = [
  { points: points([0, 58], [0, 44], [0, 36], [0, 25]), width: 3.2, surface: 'dirt' },
  {
    points: points([0, 26], [-5, 23.5], [-9.5, 19], [-10, 12], [-9.5, 4], [-12, -4], [-12, -14]),
    width: 2.8,
    surface: 'dirt'
  },
  {
    points: points([0, 26], [5, 23.5], [9.5, 19], [10, 12], [11, 4], [12, -4], [12, -14]),
    width: 2.8,
    surface: 'dirt'
  },
  { points: points([-10, 9.6], [-17, 9.4]), width: 2.4, surface: 'dirt' },
  { points: points([10, 9.6], [17, 9.4]), width: 2.4, surface: 'dirt' },
  { points: points([0, 26], [8, 26]), width: 2.2, surface: 'dirt' },
  { points: points([-12, -5], [-21, -6]), width: 1.7, surface: 'dirt' },
  { points: points([12, -5], [21, -6]), width: 1.7, surface: 'dirt' },
  { points: points([-6, 24], [-12, 25]), width: 1.6, surface: 'dirt' },
  { points: points([-14, 26], [-22, 22], [-29, 21.5]), width: 1.5, surface: 'dirt' },
  { points: points([-34, -14.5], [-12, -15], [12, -15], [34, -14.5]), width: 4.2, surface: 'stone' },
  { points: points([-26, -15], [-26, -17.8]), width: 2.6, surface: 'stone' },
  { points: points([-11, -15], [-11, -20.8]), width: 2.6, surface: 'stone' },
  { points: points([8, -15], [8, -21.8]), width: 2.6, surface: 'stone' },
  { points: points([25, -15], [25, -17.8]), width: 2.6, surface: 'stone' }
];

/** Only a strip of open land lies outside the gate: a small field on each side of the road... */
export const PADDIES: readonly Paddy[] = [
  { x: -10.5, z: 48, width: 13, depth: 9, ripe: true },
  { x: 10.5, z: 48, width: 13, depth: 9, ripe: false }
];
/** ...and beside each field a pasture, kept free of trees. */
export const PASTURES: readonly (Vec2 & { width: number; depth: number })[] = [
  { x: -26, z: 48, width: 16, depth: 9.5 },
  { x: 26, z: 48, width: 16, depth: 9.5 }
];

export const BOUNDS = { minX: -42, maxX: 42, minZ: -32, maxZ: 50 };
export const SPAWN: Vec2 = { x: 0, z: 34 };
export const GATE: Vec2 = { x: 0, z: 32 };
export const WELL: Vec2 = { x: 9, z: 3.5 };
export const BANYAN: Vec2 = { x: -14.5, z: 1 };
/** Brick yard in front of the communal house. */
export const YARD = { x: 0, z: 6, width: 15, depth: 11 };
/** Height of the brick yard and of each road; every road lies a little above the one before, or crossings flicker. */
export const YARD_HEIGHT = 0.075;
export const roadHeight = (road: number): number => 0.034 + road * 0.004;

export function distanceToSegment(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t);
}

/** Height of the grass, road or yard at a place on land. */
export function groundHeight(p: Vec2): number {
  let height = Math.abs(p.x - YARD.x) < YARD.width / 2 && Math.abs(p.z - YARD.z) < YARD.depth / 2 ? YARD_HEIGHT : 0;
  ROADS.forEach(({ points: line, width }, i) => {
    if (line.some((b, k) => k > 0 && distanceToSegment(p, line[k - 1], b) < width / 2)) height = Math.max(height, roadHeight(i));
  });
  return height;
}

/** Half-moon pond: the straight side faces the yard. */
export const POND = { x: 0, z: 14.2, radius: 6.1 };
export const CANAL = { z: 39.5, halfWidth: 2.5, bridgeHalfWidth: 1.65 };
const BRIDGE_HALF_LENGTH = 3.75;

/** Height of the arched bridge deck above the ground; 0 beside the bridge. */
export function bridgeHeight({ x, z }: Vec2): number {
  const along = z - CANAL.z;
  if (Math.abs(x) > CANAL.bridgeHalfWidth || Math.abs(along) > BRIDGE_HALF_LENGTH) return 0;
  return 0.24 + 0.91 * Math.cos((along / 3.5) * 1.45);
}

/** Bamboo fences, each running east to west. */
export const FENCES = [
  { fromX: -29, toX: -17, z: 15.5 },
  { fromX: 17, toX: 29, z: 15.5 },
  { fromX: -29, toX: -18, z: 3 },
  { fromX: 18, toX: 29, z: 3 },
  { fromX: 18, toX: 29, z: -1.8 },
  { fromX: -29, toX: -18, z: -1.8 }
] as const;

/** Turns a point given in a building's own axes into a village point. */
export function toVillage(place: Pick<Site, 'x' | 'z' | 'facing'>, x: number, z: number): Vec2 {
  const cos = Math.cos(place.facing);
  const sin = Math.sin(place.facing);
  return { x: place.x + x * cos + z * sin, z: place.z - x * sin + z * cos };
}

/** Front steps that stand out from the walls. */
const STEPS = { halfWidth: 1.1, depth: 1 };
const WITH_STEPS: readonly string[] = ['summary', 'education', 'skills'];

/** Metres from a point to the walls or front steps of a landmark; 0 inside. */
export function gapToSite(place: Site, p: Vec2): number {
  const cos = Math.cos(place.facing);
  const sin = Math.sin(place.facing);
  const dx = p.x - place.x;
  const dz = p.z - place.z;
  const x = Math.abs(dx * cos - dz * sin);
  const z = dx * sin + dz * cos;
  const gap = (halfWidth: number, back: number, front: number) =>
    Math.hypot(Math.max(0, x - halfWidth), Math.max(0, z - front, back - z));
  const walls = gap(place.halfWidth, -place.halfDepth, place.halfDepth);
  if (!WITH_STEPS.includes(place.id)) return walls;
  return Math.min(walls, gap(STEPS.halfWidth, 0, place.halfDepth + STEPS.depth));
}

export function doorOf(place: Site): Vec2 {
  return toVillage(place, 0, place.doorDistance);
}

export function siteById(id: string): Site {
  const found = SITES.find((s) => s.id === id);
  if (!found) throw new Error(`No landmark for CV section "${id}"`);
  return found;
}

const circle = (at: Vec2, radius: number): Obstacle => ({ kind: 'circle', ...at, radius });
const box = (at: Vec2, halfWidth: number, halfDepth: number, facing = 0): Obstacle => ({
  kind: 'box',
  ...at,
  halfWidth,
  halfDepth,
  facing
});
const footprint = (s: Site) => box(s, s.halfWidth, s.halfDepth, s.facing);

function furniture(): Obstacle[] {
  const summary = siteById('summary');
  const education = siteById('education');
  const skills = siteById('skills');
  const contact = siteById('contact');
  const sides = [-1, 1];
  const beside = (s: Site, x: number, z: number, halfWidth: number, halfDepth: number) =>
    box(toVillage(s, x, z), halfWidth, halfDepth, s.facing);
  return [
    ...sides.map((k) => circle(toVillage(summary, k * 2.4, 5.3), 0.55)),
    ...sides.flatMap((k) => [9, 11.5].map((z) => circle(toVillage(summary, k * 6.6, z), 0.4))),
    ...WITH_STEPS.map(siteById).map((s) => beside(s, 0, s.halfDepth + STEPS.depth / 2, STEPS.halfWidth, STEPS.depth / 2)),
    ...sides.map((k) => beside(education, k * 1.7, 5.95, 0.9, 1.6)),
    ...sides.map((k) => beside(education, k * 4.6, 4.6, 0.65, 0.45)),
    beside(skills, 3.4, 4.6, 0.95, 0.8),
    beside(skills, 1.6, 4.7, 0.4, 0.4),
    beside(skills, -3.5, 4.85, 1.5, 0.9),
    beside(skills, 5.1, 0.7, 0.5, 0.9),
    circle(toVillage(contact, 2.9, 2.2), 0.4),
    ...SITES.filter((s) => s.halfWidth === TOWER.halfWidth && s.halfDepth === TOWER.halfDepth).flatMap((s) =>
      sides.map((k) => circle(toVillage(s, k * 2.6, 4.2), 0.15))
    ),
    ...HUTS.map((s) => circle(toVillage(s, 4.2, -0.6), 1.15))
  ];
}

function water(): Obstacle[] {
  const strips = 8;
  const outer = POND.radius + 0.4;
  const pond = Array.from({ length: strips }, (_, i) => {
    const near = (outer * i) / strips;
    const halfChord = Math.sqrt(outer * outer - near * near);
    return box({ x: POND.x, z: POND.z + near + outer / strips / 2 }, halfChord, outer / strips / 2);
  });
  const reach = 60;
  const canal = [-1, 1].map((k) =>
    box({ x: k * (CANAL.bridgeHalfWidth + reach), z: CANAL.z }, reach, CANAL.halfWidth)
  );
  return [...pond, ...canal];
}

/** Everything that stops the visitor, except the scattered trees. */
export const STATIC_OBSTACLES: readonly Obstacle[] = [
  ...SITES.map(footprint),
  ...HUTS.map(footprint),
  ...furniture(),
  ...water(),
  ...PADDIES.map((p) => box(p, p.width / 2 + 0.4, p.depth / 2 + 0.4)),
  ...FENCES.map((f) => box({ x: (f.fromX + f.toX) / 2, z: f.z }, (f.toX - f.fromX) / 2, 0.1)),
  ...[-1, 1].flatMap((k) => [
    box({ x: GATE.x + k * 2.9, z: GATE.z }, 1, 1),
    box({ x: GATE.x + k * 9.8, z: GATE.z }, 6, 0.3)
  ]),
  circle(WELL, 0.7),
  circle(BANYAN, 2.2)
];
