/**
 * Water buffalo of the swamp kind, modelled in clay after photos: the broad flat face hangs steeply down, lower than the
 * withers; the muzzle is square, the ears are as long as the face is wide, and the horns form a crescent.
 * It looks towards +Z and stands mid-step.
 */
import { BufferGeometry, CatmullRomCurve3, CircleGeometry, Color, MathUtils, Vector3 } from 'three';
import type { Builder } from './builder';
import { egg, SIDES, stick } from './character-shapes';
import { Clay, joined, lines } from './clay';
import { geometryFrom, limb, paint, sweep } from './geometry';
import type { Point } from './geometry';

const HIDE = '#5c5653';
const FACE = '#645e5a';
const PALE = '#94897e';
const TUFT = '#3f3835';
const NOSE = '#1d1918';
const LIP = '#8f857b';
const HORN = '#7a7168';
const HOOF = '#26211f';

/** Where each foot stands: a slow step. */
const FRONT_STEP = [0.12, -0.1];
const BACK_STEP = [-0.12, 0.1];

/** The face hangs this far below the horizon. */
const HANG = 0.97;
const POLL: Point = [0, 1.33, 1.06];

/** Place on the head: `down` metres from the poll towards the nose, `out` metres in front of the skull's middle. */
function onHead(x: number, down: number, out: number): Point {
  const [sin, cos] = [Math.sin(HANG), Math.cos(HANG)];
  return [x, POLL[1] - down * sin + out * cos, POLL[2] + down * cos + out * sin];
}
/** The same for directions. */
function headwise(x: number, down: number, out: number): Point {
  const [px, py, pz] = onHead(x, down, out);
  return [px, py - POLL[1], pz - POLL[2]];
}

function addHead(clay: Clay): void {
  /** Radii: across the face, through the head, along the face. */
  const lump = (x: number, down: number, out: number, radius: Point, color: string, melt: number) =>
    clay.egg(onHead(x, down, out), radius, color, melt, HANG);
  // Skull, long flat face, nose bridge and lower jaw.
  lump(0, 0.1, -0.03, [0.155, 0.125, 0.15], FACE, 0.08);
  lump(0, 0.0, -0.01, [0.1, 0.075, 0.075], TUFT, 0.05);
  lump(0, 0.33, 0.0, [0.128, 0.09, 0.27], FACE, 0.06);
  lump(0, 0.4, 0.05, [0.08, 0.045, 0.2], FACE, 0.05);
  clay.bone(onHead(0, 0.24, -0.13), onHead(0, 0.58, -0.05), 0.095, 0.075, FACE, 0.07);
  for (const side of SIDES) {
    lump(side * 0.115, 0.2, 0.025, [0.052, 0.058, 0.085], '#6e6761', 0.045);
    lump(side * 0.075, 0.25, -0.11, [0.07, 0.115, 0.15], FACE, 0.06);
    // Straight sides from the cheeks to the muzzle, without a waist.
    clay.bone(onHead(side * 0.075, 0.28, -0.02), onHead(side * 0.062, 0.59, -0.01), 0.075, 0.07, FACE, 0.05);
    // Square muzzle: a full upper lip on each side.
    lump(side * 0.06, 0.61, -0.005, [0.074, 0.088, 0.075], FACE, 0.05);
    clay.bone(onHead(side * 0.12, 0.1, -0.06), onHead(side * 0.2, 0.115, -0.075), 0.05, 0.034, HIDE, 0.04);
  }
  lump(0, 0.645, 0.058, [0.088, 0.045, 0.062], NOSE, 0.016);
  lump(0, 0.635, -0.082, [0.095, 0.045, 0.07], LIP, 0.03);
}

function body(): Clay {
  const clay = new Clay()
    // Deep barrel, chest, withers, spine and rump.
    .egg([0, 0.95, -0.2], [0.46, 0.46, 0.78], HIDE, 0.1)
    .egg([0, 0.98, 0.42], [0.34, 0.44, 0.36], HIDE, 0.2)
    .egg([0, 1.29, 0.36], [0.14, 0.15, 0.36], HIDE, 0.2)
    .bone([0, 1.36, 0.1], [0, 1.35, -0.72], 0.055, 0.055, HIDE, 0.16)
    .egg([0, 1.08, -0.8], [0.33, 0.33, 0.34], HIDE, 0.18)
    // Neck: deep, with a crest on top and a pale band on the throat.
    .bone([0, 1.06, 0.56], [0, 1.13, 0.98], 0.29, 0.185, HIDE, 0.14)
    .bone([0, 1.32, 0.5], [0, 1.28, 1.0], 0.1, 0.09, HIDE, 0.14)
    .egg([0, 0.89, 0.8], [0.09, 0.1, 0.2], PALE, 0.12, -0.2);
  addHead(clay);
  SIDES.forEach((side, i) => {
    const front = 0.44 + FRONT_STEP[i];
    const back = -0.86 + BACK_STEP[i];
    clay
      // Front leg: shoulder blade, upper arm, knee, shank, fetlock.
      .egg([side * 0.27, 1.02, 0.4], [0.12, 0.31, 0.19], HIDE, 0.09, -0.2)
      .bone([side * 0.25, 0.83, 0.44], [side * 0.22, 0.45, 0.45 + FRONT_STEP[i] * 0.5], 0.13, 0.076, HIDE, 0.08)
      .egg([side * 0.22, 0.44, 0.46 + FRONT_STEP[i] * 0.5], [0.08, 0.085, 0.084], HIDE, 0.05)
      .bone([side * 0.22, 0.4, 0.45 + FRONT_STEP[i] * 0.5], [side * 0.22, 0.17, front], 0.064, 0.056, PALE, 0.04)
      .egg([side * 0.22, 0.13, front + 0.015], [0.074, 0.05, 0.082], PALE, 0.04)
      // Hind leg: hip bone, thigh, hock, shank, fetlock.
      .egg([side * 0.24, 1.28, -0.62], [0.09, 0.06, 0.1], HIDE, 0.13)
      .egg([side * 0.25, 0.92, -0.8], [0.14, 0.33, 0.25], HIDE, 0.1, 0.15)
      .bone([side * 0.25, 0.76, -0.82], [side * 0.23, 0.48, -0.98 + BACK_STEP[i] * 0.6], 0.145, 0.072, HIDE, 0.09)
      .egg([side * 0.23, 0.46, -1.0 + BACK_STEP[i] * 0.6], [0.062, 0.085, 0.078], HIDE, 0.05)
      .bone([side * 0.23, 0.42, -0.97 + BACK_STEP[i] * 0.6], [side * 0.23, 0.17, back], 0.062, 0.056, PALE, 0.04)
      .egg([side * 0.23, 0.13, back + 0.015], [0.074, 0.05, 0.082], PALE, 0.04);
  });
  return clay;
}

/** Sparse hair and dried mud: soft blotches and a dusty back. */
function hide(color: Color, at: Vector3, normal: Vector3): void {
  const blotch = Math.sin(at.x * 9 + at.z * 6.1) * Math.sin(at.y * 8.3 - at.z * 4.7) * Math.sin(at.z * 11 + at.y * 5);
  color.multiplyScalar(1 + 0.12 * blotch + 0.1 * Math.max(0, normal.y));
}

/** The head looks a little aside. Only the neck bends; the head turns as one piece, or the face would be skewed. */
function turnHead(g: BufferGeometry): BufferGeometry {
  const pivot = 0.7;
  const spot = new Vector3();
  const up = new Vector3(0, 1, 0);
  const position = g.getAttribute('position');
  const normal = g.getAttribute('normal');
  for (let i = 0; i < position.count; i++) {
    spot.fromBufferAttribute(position, i);
    const angle = 0.28 * MathUtils.smoothstep(spot.z, 0.5, 0.95);
    if (!angle) continue;
    spot.z -= pivot;
    spot.applyAxisAngle(up, angle);
    position.setXYZ(i, spot.x, spot.y, spot.z + pivot);
    spot.fromBufferAttribute(normal, i).applyAxisAngle(up, angle);
    normal.setXYZ(i, spot.x, spot.y, spot.z);
  }
  return g;
}

/** Crescent horn in the plane of the forehead, with growth rings, broad and flat at the root. */
function horn(side: number): BufferGeometry {
  const curve = new CatmullRomCurve3(
    [[0.08, 0.045, -0.02], [0.22, 0.06, -0.04], [0.38, 0.015, -0.07], [0.49, -0.1, -0.09], [0.5, -0.24, -0.09], [0.41, -0.36, -0.06]].map(
      ([x, down, out]) => new Vector3(...onHead(side * x, down, out))
    )
  );
  const [rows, sides] = [22, 8];
  const face = new Vector3(...headwise(0, 0, 1));
  const position: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= rows; i++) {
    const t = i / rows;
    const center = curve.getPoint(t);
    const along = curve.getTangent(t);
    const across = face.clone().cross(along).normalize();
    const out = along.clone().cross(across);
    const ringed = 1 + (i % 2 ? 0.045 : -0.045) * MathUtils.smoothstep(0.75 - t, 0, 0.3);
    const radius = Math.max(0.006, 0.078 * Math.pow(1 - t, 0.7)) * ringed;
    for (let k = 0; k < sides; k++) {
      const angle = (k / sides) * Math.PI * 2;
      const p = center.clone().addScaledVector(across, Math.sin(angle) * radius).addScaledVector(out, Math.cos(angle) * radius * 0.7);
      position.push(p.x, p.y, p.z);
      if (i === rows) continue;
      const a = i * sides + k;
      const b = i * sides + ((k + 1) % sides);
      index.push(a, b + sides, b, a, a + sides, b + sides);
    }
  }
  const g = geometryFrom(position, position.slice(), index);
  g.computeVertexNormals();
  const tip = curve.getPoint(1);
  return paint(g, HORN, (x, y, z) => 1.1 - 0.7 * MathUtils.smoothstep(0.35 - tip.distanceTo(new Vector3(x, y, z)), 0, 0.35));
}

/** Long leaf-shaped ear, hollow like a scoop, with pale hair inside. It opens forwards and droops a little. */
function ear(side: number): BufferGeometry {
  const root = new Vector3(...onHead(side * 0.175, 0.115, -0.07));
  const along = new Vector3(side, -0.3, -0.12).normalize();
  const front = new Vector3(side * 0.1, -0.1, 1).normalize();
  const up = front.clone().cross(along).multiplyScalar(side).normalize();
  const [rows, columns] = [8, 6];
  const position: number[] = [];
  const colors: number[] = [];
  const index: number[] = [];
  const [inner, outer, rim] = [new Color('#a8998c'), new Color(HIDE), new Color(TUFT)];
  // The hollow side first, then the back, a finger's breadth behind it.
  for (const back of [0, 1]) {
    for (let i = 0; i <= rows; i++) {
      const t = i / rows;
      const half = 0.1 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.13 + t * 0.87)), 0.75) + 0.004;
      for (let k = 0; k <= columns; k++) {
        const v = (k / columns) * 2 - 1;
        const edge = Math.max(Math.abs(v), t > 0.85 ? (t - 0.85) / 0.15 : 0);
        const deep = (1 - v * v) * (0.045 * (1 - t * 0.6)) + back * 0.012 * (1 - edge ** 4);
        const p = root.clone()
          .addScaledVector(along, t * 0.36)
          .addScaledVector(up, v * half - 0.05 * t * t)
          .addScaledVector(front, -deep);
        position.push(p.x, p.y, p.z);
        const hair = 0.88 + 0.2 * (k % 2);
        const color = back ? outer.clone() : inner.clone().multiplyScalar(hair).lerp(rim, edge ** 5 * 0.9);
        colors.push(color.r, color.g, color.b);
        if (i === rows || k === columns) continue;
        const o = back * (rows + 1) * (columns + 1);
        const a = o + i * (columns + 1) + k;
        const [b, c, d] = [a + 1, a + columns + 1, a + columns + 2];
        if (side > 0 === !back) index.push(a, c, b, b, c, d);
        else index.push(a, b, c, b, d, c);
      }
    }
  }
  const g = geometryFrom(position, position.slice(), index, colors);
  g.computeVertexNormals();
  return g;
}

/** Almond-shaped eye at the edge of the forehead, lying in the skin below a heavy lid. */
function eye(clay: Clay, side: number): BufferGeometry[] {
  const center = clay.cast(onHead(0, 0.215, 0.015), headwise(side, 0, 0.3));
  const spot = clay.patch(center, [0, -0.6, 0.8]);
  const disc = (rx: number, ry: number, color: string, lift: number, x = 0, y = 0) =>
    stick(new CircleGeometry(1, 14).scale(rx, ry, 1).translate(x, side * -y, 0), spot, color, lift);
  const lid = [-1, -0.6, -0.2, 0.2, 0.6, 1].map((k): Point => {
    const { at, normal } = spot(k * 0.038, side * -0.021 * (1 - k * k * 0.9));
    at.addScaledVector(normal, 0.001);
    return [at.x, at.y, at.z];
  });
  return [
    disc(0.037, 0.024, '#1a1513', 0.002),
    disc(0.024, 0.02, '#38241a', 0.0032),
    disc(0.016, 0.015, '#070504', 0.0044),
    disc(0.005, 0.0045, '#f4efe6', 0.0056, 0.007, 0.008),
    sweep(lid, 0.008, 0.007, 6, '#4b4441')
  ];
}

/** Wide comma-shaped nostril on the bare nose. */
function nostril(clay: Clay, side: number): BufferGeometry {
  const center = clay.cast(onHead(side * 0.05, 0.64, 0.03), headwise(side * 0.3, 0.75, 1));
  const flat = new CircleGeometry(1, 12).scale(0.024, 0.017, 1);
  return stick(flat, clay.patch(center, headwise(side * 0.8, -0.6, 0)), '#040303', 0.002);
}

function makeBuffalo(): BufferGeometry {
  const clay = body();
  // Two nets over the same clay, a fine one for the head; they overlap a little at the neck.
  const trunk = [
    lines([-0.62, 0.07], [0.62, 0]),
    lines([0.05, 0.062], [1.6, 0]),
    lines([-1.3, 0.08], [0.94, 0])
  ] as const;
  const head = [
    lines([-0.34, 0.045], [-0.2, 0.027], [0.2, 0.045], [0.34, 0]),
    lines([0.62, 0.031], [1.56, 0]),
    lines([0.86, 0.031], [1.62, 0])
  ] as const;
  const mouth = Array.from({ length: 11 }, (_, i): Point => {
    const angle = -0.25 + (i / 10) * (Math.PI + 0.5);
    const { x, y, z } = clay.cast(onHead(0, 0.6, -0.058), headwise(Math.cos(angle), Math.sin(angle), -0.12));
    return [x, y, z];
  });
  const hooves = SIDES.flatMap((side, i) =>
    [[0.22, 0.455 + FRONT_STEP[i]], [0.23, -0.845 + BACK_STEP[i]]].flatMap(([x, z]) =>
      SIDES.map((toe) =>
        limb([side * x + toe * 0.037, 0.115, z], [side * x + toe * 0.042, 0, z + 0.025], 0.046, 0.058, { sides: 8, segments: 1, closed: true }, HOOF)
      )
    )
  );
  const tail = new CatmullRomCurve3(
    [[0, 1.23, -1.09], [0.02, 1.13, -1.17], [0.05, 0.85, -1.2], [0.1, 0.6, -1.16]].map(([x, y, z]) => new Vector3(x, y, z))
  ).getPoints(8).map(({ x, y, z }): Point => [x, y, z]);
  return joined([
    ...[
      clay.skin(trunk, hide),
      clay.skin(head, hide, 0.03),
      sweep(mouth, 0.005, 0.005, 4, '#120e0d'),
      ...SIDES.flatMap((side) => [horn(side), ear(side), nostril(clay, side), ...eye(clay, side)])
    ].map(turnHead),
    ...hooves,
    sweep(tail, 0.036, 0.014, 6, HIDE),
    egg(0.032, 0.11, 0.032, HOOF, 7, 6).rotateZ(0.2).translate(0.115, 0.52, -1.15)
  ]);
}

let made: BufferGeometry | undefined;

export function buffalo(b: Builder): void {
  made ??= makeBuffalo();
  b.add(made);
}
