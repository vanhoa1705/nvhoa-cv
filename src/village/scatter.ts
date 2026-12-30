/** Decides where every plant, tuft and pebble goes. The same seed always gives the same village. */
import { BANYAN, BOUNDS, CANAL, GATE, HUTS, PADDIES, PASTURES, POND, ROADS, STATIC_OBSTACLES, WELL, YARD, siteById, toVillage } from './layout';
import type { Obstacle, Vec2 } from './layout';
import type { PlantKind } from './plants';
import { pick, randomFrom } from './random';
import type { Random } from './random';
import { roadLine } from './roads';

export interface Placement {
  x: number;
  z: number;
  scale: number;
  turn: number;
  tint: string;
}

export interface Scatter {
  plants: Record<PlantKind, Placement[]>;
  grass: Placement[];
  flowers: Placement[];
  rice: Placement[];
  pebbles: Placement[];
}

type Circle = Vec2 & { radius: number };

const LEAF_TINTS = ['#ffffff', '#f1f7dc', '#e2efcf', '#fff7d6'] as const;
const GRASS_TINTS = ['#76963e', '#86a446', '#688c38', '#96b054'] as const;
const FLOWER_TINTS = ['#ffd84a', '#fff6ea', '#f08ab0'] as const;
const RIPE_TINTS = ['#e6c65c', '#d9b548', '#cdbb55'] as const;
const YOUNG_TINTS = ['#9fc34e', '#8db644', '#b0cf5c'] as const;
const PEBBLE_TINTS = ['#a39a8c', '#938a7c', '#867d70'] as const;
const BROAD_KINDS = ['broad-a', 'broad-b', 'broad-c'] as const;

const ROAD_LINES = ROADS.map((road) => ({ road, line: roadLine(road) }));

/** Open space kept around landmarks so that crowns never cover a roof or a door. */
const KEEP_OPEN: readonly Circle[] = [
  { ...siteById('summary'), radius: 8 },
  { ...siteById('education'), radius: 8 },
  { ...siteById('skills'), radius: 7.5 },
  { ...siteById('contact'), radius: 4.5 },
  ...['unibiz', 'goldeneye', 'flynk', 'relia'].map((id) => ({ ...siteById(id), radius: 6 })),
  ...HUTS.map((hut) => ({ ...hut, radius: 4.8 })),
  { ...GATE, radius: 5 },
  { ...WELL, radius: 1.6 },
  { ...BANYAN, radius: 3.5 },
  { x: POND.x, z: 17, radius: 6.8 },
  { x: 0, z: 3, radius: 7 },
  { x: 0, z: 8, radius: 7 }
];

function outsideBox(p: Vec2, box: Vec2 & { halfWidth: number; halfDepth: number }): number {
  return Math.max(Math.abs(p.x - box.x) - box.halfWidth, Math.abs(p.z - box.z) - box.halfDepth);
}

/** Distance from a point to an obstacle; negative inside. */
function outside(p: Vec2, o: Obstacle): number {
  const dx = p.x - o.x;
  const dz = p.z - o.z;
  if (o.kind === 'circle') return Math.hypot(dx, dz) - o.radius;
  const cos = Math.cos(o.facing);
  const sin = Math.sin(o.facing);
  return Math.max(Math.abs(dx * cos - dz * sin) - o.halfWidth, Math.abs(dx * sin + dz * cos) - o.halfDepth);
}

/** A cheap first look: most obstacles are far away from any one spot. */
function isFar(p: Vec2, o: Obstacle, gap: number): boolean {
  const reach = (o.kind === 'circle' ? o.radius : o.halfWidth + o.halfDepth) + 2 * Math.abs(gap);
  return Math.abs(p.x - o.x) > reach || Math.abs(p.z - o.z) > reach;
}

/** Is any point of the line within `reach` of the spot? Compares sides first, because `hypot` is slow. */
function passesBy(line: readonly Vec2[], p: Vec2, reach: number): boolean {
  for (const q of line) {
    const dx = Math.abs(q.x - p.x);
    const dz = Math.abs(q.z - p.z);
    if (dx <= reach && dz <= reach && Math.hypot(dx, dz) <= reach) return true;
  }
  return false;
}

/** Is the spot at least `gap` away from roads, water, fields and everything built? */
function isBare(p: Vec2, gap: number): boolean {
  return (
    Math.abs(p.z - CANAL.z) > CANAL.halfWidth + gap &&
    outsideBox(p, { x: YARD.x, z: YARD.z, halfWidth: YARD.width / 2, halfDepth: YARD.depth / 2 }) > gap &&
    STATIC_OBSTACLES.every((o) => isFar(p, o, gap) || outside(p, o) > gap) &&
    ROAD_LINES.every(({ road, line }) => !passesBy(line, p, road.width / 2 + 0.3 + gap))
  );
}

const keepsOpen = (p: Vec2, gap: number) =>
  KEEP_OPEN.every((c) => Math.hypot(c.x - p.x, c.z - p.z) > c.radius + gap) &&
  PASTURES.every(({ x, z, width, depth }) => outsideBox(p, { x, z, halfWidth: width / 2, halfDepth: depth / 2 }) > gap);

function trees(rand: Random, plants: Scatter['plants']): void {
  const trunks: Vec2[] = [];
  for (let i = 0; i < 9000; i++) {
    const p = { x: rand(-85, 85), z: rand(-85, 78) };
    /** 1 at the village edge, more in the surrounding woods. */
    const edge = Math.max(Math.abs(p.x) / 42, p.z < 0 ? -p.z / 36 : p.z / 60);
    const woods = edge > 1;
    /** Beyond the fields nothing may stand between the camera and a visitor outside the gate. */
    const inView = p.z > 52 && p.z < 70 && Math.abs(p.x) < 50;
    const amongFields = p.z > 36 && Math.abs(p.x) < 42 && !woods;
    if (inView || rand(0, 1) < (amongFields ? 0.96 : woods ? 0 : 0.8)) continue;
    const spacing = woods ? 3.3 : 4.2;
    if (trunks.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < spacing)) continue;
    if (!keepsOpen(p, 0.7) || !isBare(p, 0.9)) continue;
    trunks.push(p);
    const chance = rand(0, 1);
    const place = (min: number, max: number): Placement => ({
      ...p,
      scale: rand(min, max),
      turn: rand(0, Math.PI * 2),
      tint: pick(rand, LEAF_TINTS)
    });
    const onEdge = edge > 0.88 && edge < 1.12;
    if (chance < (onEdge ? 0.75 : 0.12)) plants.bamboo.push(place(0.85, 1.15));
    else if (chance < 0.32 && !woods) plants.areca.push(place(0.8, 1.05));
    else plants[pick(rand, BROAD_KINDS)].push(woods ? place(0.92, 1.32) : place(0.68, 0.98));
  }
}

/** "Cau trước, chuối sau": areca palms in front of every home, and lining the communal yard. */
function arecas(rand: Random, plants: Scatter['plants']): void {
  const atHomes = HUTS.flatMap((hut) => [-3.5, 3.5].map((x) => toVillage(hut, x, 3.2)));
  const atYard = [-8.4, 8.4].flatMap((x) => [1.6, 5.2, 8.8].map((z) => ({ x, z })));
  for (const p of [...atHomes, ...atYard]) {
    const placement = { ...p, scale: rand(0.8, 1.05), turn: rand(0, Math.PI * 2), tint: pick(rand, LEAF_TINTS) };
    if (isBare(p, 0.35)) plants.areca.push(placement);
  }
}

/** Banana plants grow behind and beside the homes. */
function bananas(rand: Random, plants: Scatter['plants']): void {
  for (const hut of HUTS) {
    for (let i = 0; i < 6; i++) {
      const angle = rand(2.6, 6.2);
      const p = toVillage(hut, Math.cos(angle) * 4.7, Math.sin(angle) * 3.8);
      const placement = { ...p, scale: rand(0.8, 1.15), turn: rand(0, Math.PI * 2), tint: '#ffffff' };
      if (isBare(p, 0.35)) plants.banana.push(placement);
    }
  }
}

function shrubs(rand: Random, plants: Scatter['plants']): void {
  for (let i = 0; i < 900 && plants.shrub.length < 170; i++) {
    const p = { x: rand(-42, 42), z: rand(-32, 36) };
    if (!keepsOpen(p, -0.6) || !isBare(p, 0.3)) continue;
    plants.shrub.push({ ...p, scale: rand(0.9, 1.5), turn: rand(0, Math.PI * 2), tint: pick(rand, LEAF_TINTS) });
  }
}

function meadow(rand: Random, grass: Placement[], flowers: Placement[]): void {
  for (let i = 0; i < 26000; i++) {
    const p = { x: rand(-50, 50), z: rand(-36, 56) };
    if (!isBare(p, -0.2) || STATIC_OBSTACLES.some((o) => !isFar(p, o, 0) && outside(p, o) < 0)) continue;
    grass.push({ ...p, scale: rand(0.9, 1.7), turn: rand(0, Math.PI * 2), tint: pick(rand, GRASS_TINTS) });
    if (grass.length % 13 === 0) {
      flowers.push({ x: p.x + 0.1, z: p.z, scale: rand(1, 1.7), turn: 0, tint: pick(rand, FLOWER_TINTS) });
    }
  }
}

function rice(rand: Random): Placement[] {
  const step = 0.46;
  return PADDIES.flatMap(({ x, z, width, depth, ripe }) => {
    const rows: Placement[] = [];
    for (let i = 0.5; i < width - 0.3; i += step) {
      for (let j = 0.5; j < depth - 0.3; j += step) {
        rows.push({
          x: x - width / 2 + i + rand(-0.06, 0.06),
          z: z - depth / 2 + j + rand(-0.06, 0.06),
          scale: rand(1.5, 1.9),
          turn: rand(0, Math.PI * 2),
          tint: pick(rand, ripe ? RIPE_TINTS : YOUNG_TINTS)
        });
      }
    }
    return rows;
  });
}

/** Stones along the roads and the canal banks. */
function pebbles(rand: Random): Placement[] {
  const stone = (x: number, z: number, min: number, max: number): Placement => ({
    x,
    z,
    scale: rand(min, max),
    turn: rand(0, Math.PI * 2),
    tint: pick(rand, PEBBLE_TINTS)
  });
  const stones: Placement[] = [];
  for (const { road, line } of ROAD_LINES) {
    for (const { x, z, dx, dz } of line) {
      for (const side of [-1, 1]) {
        const reach = side * (road.width / 2 + rand(0, 0.2));
        if (rand(0, 1) < 0.62) stones.push(stone(x - dz * reach, z + dx * reach, 0.1, 0.22));
      }
    }
  }
  for (let x = -72; x < 72; x += 0.8) {
    if (Math.abs(x) < 1.9) continue;
    for (const side of [-1, 1]) {
      stones.push(stone(x + rand(-0.2, 0.2), CANAL.z + side * (CANAL.halfWidth + 0.05) + rand(-0.15, 0.15), 0.3, 0.5));
    }
  }
  const onRoad = (p: Vec2) =>
    ROAD_LINES.some(({ road, line }) => line.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < road.width / 2 - 0.1));
  return stones.filter((p) => !onRoad(p));
}

export const emptyScatter = (): Scatter => ({
  plants: { 'broad-a': [], 'broad-b': [], 'broad-c': [], bamboo: [], areca: [], banana: [], shrub: [] },
  grass: [],
  flowers: [],
  rice: [],
  pebbles: []
});

/** Pieces of work that fill `out`; run them in order. */
export function scatterSteps(out: Scatter): (() => void)[] {
  return [
    () => trees(randomFrom(5), out.plants),
    () => {
      arecas(randomFrom(11), out.plants);
      bananas(randomFrom(6), out.plants);
      shrubs(randomFrom(7), out.plants);
    },
    () => meadow(randomFrom(8), out.grass, out.flowers),
    () => {
      out.rice = rice(randomFrom(9));
      out.pebbles = pebbles(randomFrom(10));
    }
  ];
}

export function scatterVillage(): Scatter {
  const scatter = emptyScatter();
  for (const run of scatterSteps(scatter)) run();
  return scatter;
}

const TRUNK_RADIUS: Record<PlantKind, number> = {
  'broad-a': 0.5, 'broad-b': 0.5, 'broad-c': 0.5, bamboo: 0.9, areca: 0.35, banana: 0.35, shrub: 0.6
};

/** Plants the visitor can bump into. */
export function plantObstacles(scatter: Scatter): Obstacle[] {
  const inBounds = ({ x, z }: Vec2) => x > BOUNDS.minX && x < BOUNDS.maxX && z > BOUNDS.minZ && z < BOUNDS.maxZ;
  return (Object.keys(TRUNK_RADIUS) as PlantKind[]).flatMap((kind) =>
    scatter.plants[kind].filter(inBounds).map(({ x, z }): Obstacle => ({ kind: 'circle', x, z, radius: TRUNK_RADIUS[kind] }))
  );
}
