/**
 * Low-level shapes the whole village is built from. Every shape carries `position`, `normal` and `color`, so one
 * material can draw them all. Nothing here needs a browser: it runs in Node tests too.
 */
import {
  BoxGeometry, BufferGeometry, Color, Float32BufferAttribute, IcosahedronGeometry, LatheGeometry, MathUtils, Quaternion,
  SplineCurve, Vector2, Vector3
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Random } from './random';

export type Point = readonly [x: number, y: number, z: number];
/** One puff of a tree crown. */
export type Blob = readonly [x: number, y: number, z: number, radius: number, radiusY: number];
export type Shade = (x: number, y: number, z: number) => number;

export interface BlockStyle {
  rx?: number;
  ry?: number;
  rz?: number;
  round?: number;
}

export interface LimbStyle {
  sides: number;
  segments: number;
  bend?: Point;
  flare?: number;
  /** Covers the ends, for rods whose ends can be seen. */
  closed?: boolean;
}

/** Below this thickness a rounded edge is invisible, and a plain box costs 12 triangles instead of 108. */
const THIN = 0.3;
const UP = new Vector3(0, 1, 0);
const FORWARD = new Vector3(0, 0, 1);
const CARD_CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;
const GOLDEN_ANGLE = 2.39996;

export function geometryFrom(
  position: number[],
  normal: number[],
  index: number[],
  color?: number[],
  uv?: number[]
): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new Float32BufferAttribute(normal, 3));
  if (color) g.setAttribute('color', new Float32BufferAttribute(color, 3));
  if (uv) g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}

/** Colours every vertex; `shade` returns a brightness factor for a vertex position. */
export function paint(g: BufferGeometry, color: string, shade?: Shade): BufferGeometry {
  const c = new Color(color);
  const p = g.getAttribute('position');
  const colors: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const k = shade ? shade(p.getX(i), p.getY(i), p.getZ(i)) : 1;
    colors.push(Math.min(1, c.r * k), Math.min(1, c.g * k), Math.min(1, c.b * k));
  }
  return g.setAttribute('color', new Float32BufferAttribute(colors, 3)) as BufferGeometry;
}

/** A box centred on `at`, rotated around its own centre. */
export function block(
  w: number,
  h: number,
  d: number,
  color: string,
  at: Point,
  { rx = 0, ry = 0, rz = 0, round = 0.025 }: BlockStyle = {}
): BufferGeometry {
  const smallest = Math.min(w, h, d);
  const g = smallest < THIN ? new BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, 1, Math.min(round, smallest * 0.45));
  g.clearGroups();
  return paint(g.rotateX(rx).rotateZ(rz).rotateY(ry).translate(at[0], at[1], at[2]), color);
}

/** Shape turned around the Y axis; points run bottom to top along the outside. */
export function lathe(points: readonly (readonly [number, number])[], segments: number, color = '#ffffff'): BufferGeometry {
  return paint(new LatheGeometry(points.map(([x, y]) => new Vector2(x, y)), segments), color);
}

/** Like `lathe`, but with a flowing outline through the points, drawn in `rows` steps. */
export function smoothLathe(points: readonly (readonly [number, number])[], segments: number, rows: number): BufferGeometry {
  const curve = new SplineCurve(points.map(([x, y]) => new Vector2(x, y)));
  // The curve may swing a hair past the axis.
  return lathe(curve.getPoints(rows).map(({ x, y }) => [Math.max(0, x), y] as const), segments);
}

/** Smooth 20-triangle ball. */
export function ball(radius: number, color = '#ffffff'): BufferGeometry {
  const raw = new IcosahedronGeometry(1, 0);
  raw.deleteAttribute('uv');
  raw.deleteAttribute('normal');
  const g = mergeVertices(raw);
  g.setAttribute('normal', g.getAttribute('position').clone());
  return paint(g.scale(radius, radius, radius), color);
}

/** Tapered, slightly bent rod, open at both ends unless `closed`. `r1 = 0` gives a pointed tip. */
export function limb(
  from: Point,
  to: Point,
  r0: number,
  r1: number,
  { sides, segments, bend = [0, 0, 0], flare = 0, closed = false }: LimbStyle,
  color = '#ffffff'
): BufferGeometry {
  const a = new Vector3(...from);
  const b = new Vector3(...to);
  const arc = new Vector3(...bend);
  const turn = new Quaternion().setFromUnitVectors(UP, b.clone().sub(a).normalize());
  const position: number[] = [];
  const normal: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const center = a.clone().lerp(b, t).addScaledVector(arc, 4 * t * (1 - t));
    const radius = r0 + (r1 - r0) * t + (i === 0 ? flare : 0);
    for (let k = 0; k < sides; k++) {
      const angle = (k / sides) * Math.PI * 2;
      const n = new Vector3(Math.sin(angle), 0, Math.cos(angle)).applyQuaternion(turn);
      position.push(center.x + n.x * radius, center.y + n.y * radius, center.z + n.z * radius);
      normal.push(n.x, n.y, n.z);
      if (i === segments) continue;
      const p = i * sides + k;
      const q = i * sides + ((k + 1) % sides);
      index.push(p, q, q + sides);
      if (r1 > 0 || i < segments - 1) index.push(p, q + sides, p + sides);
    }
  }
  const along = UP.clone().applyQuaternion(turn);
  for (const end of closed ? [0, 1] : []) {
    if (end === 1 && r1 <= 0) continue;
    const rim = end * segments * sides;
    const o = position.length / 3;
    const facing = end ? 1 : -1;
    for (let k = 0; k < sides; k++) {
      position.push(...position.slice((rim + k) * 3, (rim + k) * 3 + 3));
      normal.push(along.x * facing, along.y * facing, along.z * facing);
    }
    for (let k = 1; k < sides - 1; k++) index.push(o, o + (end ? k : k + 1), o + (end ? k + 1 : k));
  }
  return paint(geometryFrom(position, normal, index), color);
}

/** Bent rod through all points without gaps at the joints, closed at both ends. The radius changes evenly along it. */
export function sweep(points: readonly Point[], r0: number, r1: number, sides: number, color: string): BufferGeometry {
  const path = points.map((p) => new Vector3(...p));
  const last = path.length - 1;
  const position: number[] = [];
  const normal: number[] = [];
  const index: number[] = [];
  const along = new Vector3();
  const before = new Vector3();
  const turn = new Quaternion();
  const bend = new Quaternion();
  path.forEach((center, i) => {
    along.copy(path[Math.min(last, i + 1)]).sub(path[Math.max(0, i - 1)]).normalize();
    // Carrying the turn on from joint to joint keeps the rod from twisting.
    bend.setFromUnitVectors(i === 0 ? UP : before, along);
    turn.premultiply(bend);
    before.copy(along);
    const radius = r0 + ((r1 - r0) * i) / last;
    for (let k = 0; k < sides; k++) {
      const angle = (k / sides) * Math.PI * 2;
      const n = new Vector3(Math.sin(angle), 0, Math.cos(angle)).applyQuaternion(turn);
      position.push(center.x + n.x * radius, center.y + n.y * radius, center.z + n.z * radius);
      normal.push(n.x, n.y, n.z);
      if (i === last) continue;
      const p = i * sides + k;
      const q = i * sides + ((k + 1) % sides);
      index.push(p, q, q + sides, p, q + sides, p + sides);
    }
  });
  for (let k = 1; k < sides - 1; k++) {
    const end = last * sides;
    index.push(0, k + 1, k, end, end + k, end + k + 1);
  }
  return paint(geometryFrom(position, normal, index), color);
}

/** Curved clay tile lying along +Z with a thick front edge. */
export function roofTile(width: number, length: number, arch: number, color = '#ffffff'): BufferGeometry {
  const position: number[] = [];
  const normal: number[] = [];
  const index: number[] = [];
  const steps = 4;
  for (let i = 0; i <= steps; i++) {
    const x = width * (i / steps - 0.5);
    const y = arch * Math.sin((Math.PI * i) / steps);
    const slope = (arch * Math.PI * Math.cos((Math.PI * i) / steps)) / width;
    const k = Math.hypot(slope, 1);
    for (const z of [0, length]) {
      position.push(x, y, z);
      normal.push(-slope / k, 1 / k, 0);
    }
    for (const edge of [y, -0.03]) {
      position.push(x, edge, length);
      normal.push(0, 0, 1);
    }
    if (i === steps) continue;
    const o = i * 4;
    index.push(o, o + 1, o + 5, o, o + 5, o + 4, o + 2, o + 3, o + 7, o + 2, o + 7, o + 6);
  }
  return paint(geometryFrom(position, normal, index), color);
}

/** The same tile for the distance: a low ridge without the thick edge. */
export function roofTileFar(width: number, length: number, arch: number): BufferGeometry {
  const position: number[] = [];
  const normal: number[] = [];
  for (const side of [-1, 0, 1]) {
    const y = side === 0 ? arch : 0;
    for (const z of [0, length]) {
      position.push((side * width) / 2, y, z);
      normal.push(side * 0.23, 0.97, 0);
    }
  }
  return paint(geometryFrom(position, normal, [0, 1, 3, 0, 3, 2, 2, 3, 5, 2, 5, 4]), '#ffffff');
}

/**
 * Tree crown: leaf cards scattered over the blobs. Normals point away from each blob rather than from the card, so the
 * crown shades like one soft volume. The cards carry `uv` for the leaf texture.
 */
export function leafCards(
  rand: Random,
  blobs: readonly Blob[],
  cards: number,
  size: number,
  dark: string,
  light: string
): BufferGeometry {
  const position: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  const color: number[] = [];
  const index: number[] = [];
  const darkColor = new Color(dark);
  const lightColor = new Color(light);
  const c = new Color();
  const total = blobs.reduce((sum, b) => sum + b[3] * b[3], 0);
  const top = Math.max(...blobs.map((b) => b[1] + b[4]));
  const bottom = Math.min(...blobs.map((b) => b[1] - b[4]));
  let area = 0;
  let made = 0;
  for (const [bx, by, bz, radius, radiusY] of blobs) {
    // Rounding the running total keeps the overall count exactly equal to `cards`.
    area += radius * radius;
    const count = Math.round((cards * area) / total) - made;
    made += count;
    for (let i = 0; i < count; i++) {
      const y = 1 - (2 * (i + 0.5)) / count;
      const angle = i * GOLDEN_ANGLE;
      const ring = Math.sqrt(1 - y * y);
      const depth = rand(0.72, 1.04);
      const dir = new Vector3(Math.cos(angle) * ring, y, Math.sin(angle) * ring);
      const center = new Vector3(bx + dir.x * radius * depth, by + dir.y * radiusY * depth, bz + dir.z * radius * depth);
      const facing = dir
        .clone()
        .multiplyScalar(0.75)
        .add(new Vector3(rand(-0.55, 0.55), rand(-0.1, 0.75), rand(-0.55, 0.55)))
        .normalize();
      const spin = new Quaternion().setFromAxisAngle(FORWARD, rand(0, Math.PI * 2));
      const turn = new Quaternion().setFromUnitVectors(FORWARD, facing).multiply(spin);
      const half = size * rand(0.75, 1.2);
      const height = (center.y - bottom) / (top - bottom);
      const lightness = height * 0.75 + (depth - 0.72) * 0.9 + rand(-0.14, 0.14);
      c.copy(darkColor).lerp(lightColor, MathUtils.clamp(lightness, 0, 1));
      const n = dir.add(new Vector3(0, 0.35, 0)).normalize();
      const o = position.length / 3;
      for (const [cx, cy] of CARD_CORNERS) {
        const v = new Vector3(cx * half, cy * half, 0).applyQuaternion(turn).add(center);
        position.push(v.x, Math.max(0, v.y), v.z);
        normal.push(n.x, n.y, n.z);
        uv.push((cx + 1) / 2, (cy + 1) / 2);
        color.push(c.r, c.g, c.b);
      }
      index.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
  }
  return geometryFrom(position, normal, index, color, uv);
}

/** Joins solid shapes into one non-indexed shape without `uv`. */
export function mergeSolid(parts: readonly BufferGeometry[]): BufferGeometry {
  const plain = parts.map((part) => {
    if (!part.index && !part.hasAttribute('uv')) return part;
    const g = part.index ? part.toNonIndexed() : part.clone();
    g.deleteAttribute('uv');
    return g;
  });
  const merged = mergeGeometries(plain);
  if (!merged) throw new Error('Cannot merge shapes with different attributes');
  return merged;
}
