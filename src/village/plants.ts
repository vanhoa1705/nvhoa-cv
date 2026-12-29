/** Plant shapes. Each kind has a full version and a light one for the distance; both stand on the origin. */
import { Color, Float32BufferAttribute, MathUtils, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ball, geometryFrom, leafCards, limb, mergeSolid, paint } from './geometry';
import type { Blob, Shade } from './geometry';
import { randomFrom } from './random';

export type PlantKind = 'broad-a' | 'broad-b' | 'broad-c' | 'bamboo' | 'areca' | 'banana' | 'shrub';
export type PlantDetail = 'near' | 'far';

/** `leaf` needs a leaf texture; `wood` is drawn with plain vertex colours. */
export interface PlantModel {
  leaf: BufferGeometry | null;
  wood: BufferGeometry;
}

const BARK = '#7a5a3e';
const GOLDEN = 2.4;
const barkShade =
  (height: number): Shade =>
  (_x, y) =>
    0.7 + 0.5 * MathUtils.clamp(y / height, 0, 1);

interface BroadShape {
  seed: number;
  height: number;
  width: number;
  cards: number;
  leaf: number;
  dark: string;
  light: string;
}

const BROAD: Record<'broad-a' | 'broad-b' | 'broad-c', BroadShape> = {
  'broad-a': { seed: 1, height: 5.2, width: 2.5, cards: 900, leaf: 0.3, dark: '#1f4a1c', light: '#7db244' },
  'broad-b': { seed: 2, height: 6.2, width: 2.7, cards: 1000, leaf: 0.32, dark: '#29521f', light: '#94b84c' },
  'broad-c': { seed: 3, height: 4.2, width: 2.1, cards: 760, leaf: 0.27, dark: '#1b4424', light: '#6da552' }
};

function broadleaf({ seed, height, width, cards, leaf, dark, light }: BroadShape, detail: PlantDetail): PlantModel {
  const rand = randomFrom(seed);
  const crown: Blob[] = [[0, height * 0.86, 0, width * 0.55, width * 0.36]];
  const branches = [
    limb([0, 0, 0], [0, height * 0.8, 0], height * 0.045, height * 0.02, {
      sides: 9,
      segments: 5,
      bend: [rand(-0.2, 0.2), 0, rand(-0.2, 0.2)],
      flare: height * 0.03
    })
  ];
  for (let i = 0; i < 6; i++) {
    const angle = i * 1.05 + rand(-0.3, 0.3);
    const reach = width * rand(0.45, 0.68);
    const y = height * rand(0.58, 0.82);
    const x = Math.cos(angle) * reach;
    const z = Math.sin(angle) * reach;
    crown.push([x, y, z, width * rand(0.36, 0.5), width * rand(0.22, 0.3)]);
    branches.push(
      limb([0, height * 0.42, 0], [x * 0.9, y, z * 0.9], height * 0.02, 0.01, { sides: 6, segments: 3, bend: [0, -0.15, 0] })
    );
  }
  if (detail === 'near') {
    return {
      leaf: leafCards(rand, crown, cards, leaf, dark, light),
      wood: paint(mergeSolid(branches), BARK, barkShade(height))
    };
  }
  const trunk = limb([0, 0, 0], [0, height * 0.8, 0], height * 0.05, height * 0.02, { sides: 5, segments: 1 });
  return {
    leaf: leafCards(rand, crown, Math.round(cards * 0.17), leaf * 2.1, dark, light),
    wood: paint(trunk, BARK, barkShade(height))
  };
}

function bamboo(detail: PlantDetail): PlantModel {
  const rand = randomFrom(9);
  const colors = ['#8fa84a', '#a3b557', '#7c9a42'];
  const crown: Blob[] = [];
  const canes: BufferGeometry[] = [];
  for (let i = 0; i < 11; i++) {
    const angle = i * GOLDEN;
    const spread = 0.256 * Math.sqrt(i + 0.5);
    const height = rand(4.6, 7);
    const leanX = Math.cos(angle) * rand(0.6, 1.7);
    const leanZ = Math.sin(angle) * rand(0.6, 1.7);
    const x = Math.cos(angle) * spread;
    const z = Math.sin(angle) * spread;
    for (const t of [0.55, 0.75, 0.95]) crown.push([x + leanX * t, height * t, z + leanZ * t, 0.5, 0.62]);
    if (detail === 'far') continue;
    const bend = [-leanX * 0.22, 0, -leanZ * 0.22] as const;
    const style = { sides: 7, segments: 6, bend };
    canes.push(limb([x, 0, z], [x + leanX, height, z + leanZ], 0.065, 0.02, style, colors[i % 3]));
    for (let ring = 1; ring < 9; ring++) {
      const t = ring / 10;
      const sway = 0.88 * t * (1 - t);
      const cx = x + leanX * (t - sway);
      const cz = z + leanZ * (t - sway);
      const radius = 0.078 - t * 0.03;
      const from = [cx, height * t - 0.02, cz] as const;
      canes.push(limb(from, [cx, height * t + 0.03, cz], radius, radius, { sides: 7, segments: 1 }, '#5f7a34'));
    }
  }
  if (detail === 'near') {
    return { leaf: leafCards(rand, crown, 760, 0.24, '#41691f', '#b9cf5e'), wood: mergeSolid(canes) };
  }
  for (let i = 0; i < 6; i++) {
    const x = Math.cos(i * GOLDEN);
    const z = Math.sin(i * GOLDEN);
    const style = { sides: 4, segments: 1 };
    canes.push(limb([x * 0.4, 0, z * 0.4], [x * 1.4, 5.6, z * 1.4], 0.08, 0.03, style, colors[0]));
  }
  return { leaf: leafCards(rand, crown, 170, 0.52, '#41691f', '#b9cf5e'), wood: mergeSolid(canes) };
}

interface FrondShape {
  length: number;
  width: number;
  leaflets: number;
  droop: number;
  dark: string;
  light: string;
  /** One wide torn blade (banana) instead of narrow leaflets (palm). */
  blade?: boolean;
}

function frond({ length, width, leaflets, droop, dark, light, blade = false }: FrondShape): BufferGeometry {
  const position: number[] = [];
  const normal: number[] = [];
  const color: number[] = [];
  const index: number[] = [];
  const darkColor = new Color(dark);
  const lightColor = new Color(light);
  const c = new Color();
  const rib = (t: number) => new Vector3(0, length * (0.55 * t - droop * t * t), length * t * 0.92);
  /** Flat piece seen from both sides; `tones` go from dark (0) to light (1). */
  const piece = (corners: Vector3[], tones: number[]) => {
    const o = position.length / 3;
    corners.forEach((v, i) => {
      const n = new Vector3(v.x * 0.4, 1, 0.1).normalize();
      position.push(v.x, v.y, v.z);
      normal.push(n.x, n.y, n.z);
      c.copy(darkColor).lerp(lightColor, tones[i]);
      color.push(c.r, c.g, c.b);
    });
    for (let i = 1; i < corners.length - 1; i++) index.push(o, o + i, o + i + 1, o, o + i + 1, o + i);
  };
  for (let i = 0; i < leaflets; i++) {
    const t = (blade ? 0.16 : 0.12) + (0.86 * i) / leaflets;
    const p = rib(t);
    const q = rib(Math.min(1, t + (blade ? 0.8 : 0.55) / leaflets));
    const reach = Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.93 + 0.04)), 0.6) * width;
    for (const side of [-1, 1]) {
      const x = side * reach;
      if (blade) {
        const near = new Vector3(x, p.y - reach * 0.35, p.z + 0.08);
        const next = new Vector3(x, q.y - reach * 0.35, q.z + 0.08);
        piece([p, near, next, q], [0.9, 0.35, 0.5, 1]);
      } else {
        piece([p, new Vector3(x, p.y - reach * 0.55, p.z + reach * 0.65), q], [0.5, 1, 0.3]);
      }
    }
  }
  const stem = Array.from({ length: 6 }, (_, i) => {
    const from = rib(i / 6);
    const to = rib((i + 1) / 6);
    const radius = (k: number) => 0.035 * (1 - k / 8);
    return limb(from.toArray(), to.toArray(), radius(i), radius(i + 1), { sides: 5, segments: 1 }, light);
  });
  return mergeSolid([geometryFrom(position, normal, index, color), ...stem]);
}

function fronds(count: number, y: number, shape: Omit<FrondShape, 'droop'>, droops: readonly [number, number]) {
  return Array.from({ length: count }, (_, i) =>
    frond({ ...shape, droop: droops[i % 2] }).rotateY(i * GOLDEN).translate(0, y, 0)
  );
}

function areca(detail: PlantDetail): PlantModel {
  const leaf = { length: 1.9, dark: '#2f6a2c', light: '#8dbb52' };
  const droops = [0.5, 0.85] as const;
  if (detail === 'far') {
    const trunk = limb([0, 0, 0], [0, 7, 0], 0.13, 0.09, { sides: 5, segments: 1 }, '#a3967c');
    return { leaf: null, wood: mergeSolid([trunk, ...fronds(9, 7, { ...leaf, width: 0.6, leaflets: 8 }, droops)]) };
  }
  const trunk = limb([0, 0, 0], [0, 6.4, 0], 0.13, 0.09, { sides: 9, segments: 6, flare: 0.08 }, '#a3967c');
  const rings = Array.from({ length: 16 }, (_, i) => {
    const y = 0.35 + i * 0.36;
    const radius = 0.142 - i * 0.002;
    return limb([0, y, 0], [0, y + 0.04, 0], radius, radius, { sides: 9, segments: 1 }, '#7d7160');
  });
  const crownshaft = limb([0, 6.3, 0], [0, 7.1, 0], 0.13, 0.08, { sides: 9, segments: 2 }, '#7fa24a');
  const nuts = Array.from({ length: 14 }, (_, i) =>
    ball(0.09, i % 3 ? '#d98a2c' : '#8aa83c')
      .scale(0.8, 1.2, 0.8)
      .translate(Math.cos(i * GOLDEN) * 0.26, 6.15 - (i % 5) * 0.1, Math.sin(i * GOLDEN) * 0.26)
  );
  const leaves = fronds(10, 7, { ...leaf, width: 0.55, leaflets: 20 }, droops);
  return { leaf: null, wood: mergeSolid([trunk, ...rings, crownshaft, ...leaves, ...nuts]) };
}

function banana(detail: PlantDetail): PlantModel {
  const near = detail === 'near';
  const style = near ? { sides: 9, segments: 3 } : { sides: 5, segments: 1 };
  const shape = { length: 1.9, width: 0.36, leaflets: near ? 15 : 5, dark: '#2a6a26', light: '#92c455', blade: true };
  const stem = limb([0, 0, 0], [0, 1.7, 0], 0.17, 0.1, style, '#8da05a');
  return { leaf: null, wood: mergeSolid([stem, ...fronds(9, 1.6, shape, [0.35, 0.75])]) };
}

const SHRUB: readonly Blob[] = [
  [0, 0.3, 0, 0.39, 0.17],
  [0.05, 0.5, 0.02, 0.35, 0.17],
  [-0.03, 0.69, -0.02, 0.27, 0.15],
  [0, 0.84, 0, 0.15, 0.11]
];

function shrub(detail: PlantDetail): PlantModel {
  const near = detail === 'near';
  const style = near ? { sides: 8, segments: 3, flare: 0.0175 } : { sides: 4, segments: 1 };
  return {
    leaf: leafCards(randomFrom(11), SHRUB, near ? 230 : 70, near ? 0.12 : 0.22, '#173f16', '#6fae3c'),
    wood: paint(limb([0, 0, 0], [0, 0.5, 0], 0.035, 0.02, style), BARK, barkShade(0.5))
  };
}

/** White blossom over a shrub; tinted per plant. */
export function shrubBlossom(): BufferGeometry {
  const swollen = SHRUB.map(([x, y, z, r, ry]): Blob => [x, y, z, r * 1.1, ry * 1.1]);
  return leafCards(randomFrom(111), swollen, 95, 0.075, '#ffffff', '#ffffff');
}

export function plantModel(kind: PlantKind, detail: PlantDetail): PlantModel {
  switch (kind) {
    case 'bamboo':
      return bamboo(detail);
    case 'areca':
      return areca(detail);
    case 'banana':
      return banana(detail);
    case 'shrub':
      return shrub(detail);
    default:
      return broadleaf(BROAD[kind], detail);
  }
}

/** A place on a leaf picture without holes, and how bright it is there (0 to 1). */
export interface FullSpot {
  u: number;
  v: number;
  grey: number;
}

/** Wood and leaves as one shape for the leaf material, so that a distant square of trees costs one draw instead of two. */
export function treeInOne({ leaf, wood }: { leaf: BufferGeometry; wood: BufferGeometry }, { u, v, grey }: FullSpot): BufferGeometry {
  const trunk = wood.index ? wood.toNonIndexed() : wood.clone();
  const { count } = trunk.getAttribute('position');
  trunk.setAttribute('uv', new Float32BufferAttribute(Array.from({ length: count * 2 }, (_, i) => (i % 2 ? v : u)), 2));
  const color = trunk.getAttribute('color');
  for (let i = 0; i < count; i++) color.setXYZ(i, color.getX(i) / grey, color.getY(i) / grey, color.getZ(i) / grey);
  trunk.setIndex(Array.from({ length: count }, (_, i) => i));
  const tree = mergeGeometries([leaf, trunk]);
  if (!tree) throw new Error('Cannot join the wood and the leaves of a tree');
  return tree;
}

/** The old banyan by the communal yard, with buttress and hanging roots. */
export function banyan(): PlantModel {
  const rand = randomFrom(77);
  const crown: Blob[] = [];
  const wood = [limb([0, 0, 0], [0, 5, 0], 1.15, 0.55, { sides: 14, segments: 5, flare: 0.7 })];
  const sway = () => [rand(-0.2, 0.2), 0, rand(-0.2, 0.2)] as const;
  for (let i = 0; i < 9; i++) {
    const x = Math.cos(i * 0.7);
    const z = Math.sin(i * 0.7);
    const reach = rand(0.35, 0.75) * 2.5;
    const style = { sides: 7, segments: 4, bend: sway(), flare: 0.15 };
    wood.push(limb([x * reach, 0, z * reach], [x * 0.4, 4.4, z * 0.4], 0.3, 0.16, style));
  }
  for (let i = 0; i < 13; i++) {
    const reach = 0.9 * Math.sqrt(i + 0.3) + 0.4;
    const y = rand(5.4, 7.4) - reach * 0.15;
    const x = Math.cos(i * GOLDEN) * reach;
    const z = Math.sin(i * GOLDEN) * reach;
    crown.push([x, y, z, rand(1.5, 2), rand(0.85, 1.15)]);
    wood.push(limb([0, 3.6, 0], [x, y, z], 0.28, 0.05, { sides: 7, segments: 4, bend: [0, -0.4, 0] }));
    if (i < 4) continue;
    for (let k = 0; k < 3; k++) {
      const rx = x + rand(-0.5, 0.5);
      const rz = z + rand(-0.5, 0.5);
      const style = { sides: 5, segments: 2, bend: [rand(-0.1, 0.1), 0, 0] as const };
      wood.push(limb([rx, rand(0, 1.6), rz], [rx, y - 0.4, rz], 0.035, 0.05, style));
    }
  }
  return {
    leaf: leafCards(rand, crown, 5200, 0.3, '#1c4520', '#83ae48'),
    wood: paint(mergeSolid(wood), '#806449', barkShade(5))
  };
}

/** Seven grey blades, tinted per tuft. */
export function grassTuft(): BufferGeometry {
  const rand = randomFrom(71);
  const position: number[] = [];
  const normal: number[] = [];
  const color: number[] = [];
  const index: number[] = [];
  for (let i = 0; i < 7; i++) {
    const angle = rand(0, Math.PI * 2);
    const x = rand(-0.09, 0.09);
    const z = rand(-0.09, 0.09);
    const height = rand(0.12, 0.26);
    const dx = Math.cos(angle) * rand(0.012, 0.02);
    const dz = Math.sin(angle) * rand(0.012, 0.02);
    const lean = rand(0.02, 0.12);
    const o = position.length / 3;
    position.push(x - dx, 0, z - dz, x + dx, 0, z + dz);
    position.push(x - Math.sin(angle) * lean, height, z + Math.cos(angle) * lean);
    for (const tone of [0.6, 0.6, 1]) {
      normal.push(0, 1, 0);
      color.push(tone, tone, tone);
    }
    index.push(o, o + 1, o + 2, o, o + 2, o + 1);
  }
  return geometryFrom(position, normal, index, color);
}

/** Rice stands taller than grass. */
export const riceTuft = (): BufferGeometry => grassTuft().scale(1, 1.8, 1);
export const meadowFlower = (): BufferGeometry => ball(0.04).translate(0, 0.2, 0);
export const pebble = (): BufferGeometry => ball(1).scale(1, 0.65, 1.2);
