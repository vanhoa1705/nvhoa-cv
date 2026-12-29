/** Hens and roosters: a clay body covered with rows of real feathers. They look towards +Z. */
import { CircleGeometry, Color, MathUtils, Matrix4, Vector3 } from 'three';
import type { Bone, BufferGeometry } from 'three';
import { pin } from './animal-rig';
import type { AnimalModel, Joint, Mood, Pull } from './animal-rig';
import { egg, SIDES, stick } from './character-shapes';
import { Clay, joined, lines } from './clay';
import { geometryFrom, limb } from './geometry';
import type { Point } from './geometry';
import { randomFrom } from './random';
import type { Random } from './random';

export type Feathers = 'white' | 'red' | 'gold';

interface Plumage {
  body: string;
  breast: string;
  neck: string;
  wing: string;
  /** Long feathers of wing and tail. */
  quill: string;
}
const PLUMAGE: Record<Feathers, Plumage> = {
  white: { body: '#eee4d2', breast: '#f6eee0', neck: '#fbf5ea', wing: '#e6dac5', quill: '#cfc1a8' },
  red: { body: '#8c3517', breast: '#5b2214', neck: '#e39a35', wing: '#a8431c', quill: '#1c4a42' },
  gold: { body: '#b87a3b', breast: '#d2a063', neck: '#c98a43', wing: '#a4682f', quill: '#4d3322' }
};
const RED = '#c62a22';
const SHANK = '#d8a03c';
const BEAK = '#d9a441';

/** Where the neck starts and the head is, and how far the head looks down. */
const FROM: Point = [0, 0.35, 0.1];
const HEAD: Point = [0, 0.545, 0.165];
const NOD = 0.08;

const [TRUNK, NECK, THROAT, SKULL, LEGS] = [0, 1, 2, 3, 4];
const JOINTS: readonly Joint[] = [
  { at: [0, 0.23, 0] },
  { at: [0, 0.34, 0.07], parent: TRUNK },
  { at: [0, 0.44, 0.115], parent: NECK },
  { at: [0, 0.52, 0.145], parent: THROAT },
  ...SIDES.map((side): Joint => ({ at: [side * 0.056, 0.21, 0] }))
];

const point = ({ x, y, z }: Vector3): Point => [x, y, z];

function body({ body, breast, neck }: Plumage, rooster: boolean): Clay {
  const mid: Point = [0, MathUtils.lerp(FROM[1], HEAD[1], 0.55), MathUtils.lerp(FROM[2], HEAD[2], 0.35)];
  return new Clay()
    .egg([0, 0.295, -0.02], [0.112, 0.112, 0.165], body, 0.03, -0.12)
    .egg([0, 0.285, 0.075], [0.096, 0.105, 0.095], breast, 0.06)
    .egg([0, 0.35, -0.14], [0.062, 0.062, 0.1], body, 0.06, -0.6)
    .bone(FROM, mid, rooster ? 0.08 : 0.072, rooster ? 0.052 : 0.044, neck, 0.06)
    .bone(mid, HEAD, rooster ? 0.05 : 0.042, 0.03, neck, 0.03)
    .egg(HEAD, [0.031, 0.033, 0.04], neck, 0.012, NOD);
}

interface Feather {
  length: number;
  width: number;
  color: string;
  /** How far the tip stands off the skin. */
  tip?: number;
  /** 0: round tip, 1: pointed. */
  point?: number;
}

/** One feather with its root at `root`, lying on the skin and pointing along `flow`. */
function feather(clay: Clay, root: Vector3, flow: Point, style: Feather, rand: Random): BufferGeometry {
  const { length, width, color, tip = 0.009, point = 0 } = style;
  const spot = clay.patch(root, flow);
  const position: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const tone = rand(0.9, 1.1);
  const base = new Color(color);
  const put = (x: number, y: number, lift: number, light: number) => {
    const { at, normal } = spot(x * length, y * width);
    at.addScaledVector(normal, lift);
    position.push(at.x, at.y, at.z);
    // Leaning the light sideways lets every feather show as a small roof.
    normal.addScaledVector(root.clone().sub(at).normalize(), -0.35 * x).normalize();
    normals.push(normal.x, normal.y, normal.z);
    colors.push(base.r * light * tone, base.g * light * tone, base.b * light * tone);
  };
  put(0, 0, 0.001, 0.62);
  put(0.55, -0.5, 0.002 + tip * 0.45, 0.92);
  put(0.55, 0.5, 0.002 + tip * 0.45, 0.92);
  put(0.88, -0.36 * (1 - point), 0.002 + tip * 0.8, 1.08);
  put(0.88, 0.36 * (1 - point), 0.002 + tip * 0.8, 1.08);
  put(1.03, 0, 0.002 + tip, 1.12);
  return geometryFrom(position, normals, [0, 1, 2, 1, 3, 4, 1, 4, 2, 3, 5, 4], colors);
}

/** Feathers in shifted rows over breast, back and neck. */
function coat(clay: Clay, look: Plumage, rooster: boolean, rand: Random): BufferGeometry[] {
  const out: BufferGeometry[] = [];
  for (let row = 0; row < 7; row++) {
    const z = 0.125 - row * 0.045;
    for (let k = 0; k < 12; k++) {
      const angle = ((k + (row % 2) / 2 + 0.25) / 12) * Math.PI * 2;
      const root = clay.cast([0, 0.3 + Math.max(0, -z) * 0.3, z], [Math.sin(angle), Math.cos(angle), 0.0]);
      if (root.y < 0.2) continue;
      const front = MathUtils.smoothstep(z, 0.02, 0.09) * MathUtils.smoothstep(0.36 - root.y, 0, 0.08);
      const color = `#${new Color(look.body).lerp(new Color(look.breast), front).getHexString()}`;
      out.push(feather(clay, root, [0, -0.25, -1], { length: 0.068, width: 0.066, color }, rand));
    }
  }
  // Neck feathers are narrow and hang over the shoulders.
  const rows = 5;
  for (let row = 0; row < rows; row++) {
    const t = 0.02 + (row / (rows - 1)) * 0.72;
    const axis: Point = [0, MathUtils.lerp(FROM[1], HEAD[1], t), MathUtils.lerp(FROM[2], HEAD[2], t)];
    const down: Point = [0, FROM[1] - HEAD[1], FROM[2] - HEAD[2] - 0.04];
    for (let k = 0; k < 10; k++) {
      const angle = ((k + (row % 2) / 2) / 10) * Math.PI * 2;
      const across = new Vector3(0, -down[2], down[1]).normalize().multiplyScalar(Math.cos(angle));
      const root = clay.cast(axis, [Math.sin(angle), across.y, across.z]);
      const length = (rooster ? 0.1 : 0.07) * (1 - t * 0.35);
      out.push(feather(clay, root, down, { length, width: 0.036, color: look.neck, point: 0.8, tip: 0.006 }, rand));
    }
  }
  return out;
}

/** Folded wing: a soft pad with small feathers above and long quills below. */
function wing(look: Plumage, side: number, rand: Random): BufferGeometry[] {
  const pad = new Clay()
    .egg([side * 0.1, 0.32, -0.015], [0.026, 0.066, 0.115], look.wing, 0.02, -0.12)
    .egg([side * 0.082, 0.325, -0.12], [0.018, 0.034, 0.09], look.wing, 0.03, -0.12);
  const out = [pad.skin([lines([side * 0.09 - 0.05, 0.025], [side * 0.09 + 0.05, 0]), lines([0.24, 0.032], [0.4, 0]), lines([-0.23, 0.045], [0.12, 0])])];
  const lay = (y: number, z: number, style: Feather, drop: number) => {
    const root = pad.cast([side * 0.095, y, z], [side, 0, 0]);
    out.push(feather(pad, root, [0, drop, -1], style, rand));
  };
  const quill = `#${new Color(look.quill).lerp(new Color(look.wing), 0.35).getHexString()}`;
  for (let i = 0; i < 5; i++) lay(0.288 + i * 0.011, -0.075 - i * 0.008, { length: 0.14 - i * 0.012, width: 0.032, color: quill, tip: 0.004 + i * 0.002 }, 0.08);
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 4; i++) {
      const y = 0.278 + i * 0.026 + (row % 2) * 0.01;
      lay(y, -0.045 + row * 0.042 - i * 0.004, { length: 0.062, width: 0.044, color: look.wing, tip: 0.012 }, -0.1);
    }
  }
  return out;
}

/** Tail feather bent through three points, a little hollow like a roof tile, seen from both sides. */
function plume(points: readonly Point[], width: number, color: string, side: number): BufferGeometry {
  const rows = 5;
  const [a, b, c] = points.map((p) => new Vector3(...p));
  const position: number[] = [];
  const colors: number[] = [];
  const index: number[] = [];
  const base = new Color(color);
  for (let i = 0; i <= rows; i++) {
    const t = i / rows;
    const center = a.clone().multiplyScalar((1 - t) ** 2).addScaledVector(b, 2 * t * (1 - t)).addScaledVector(c, t * t);
    const along = b.clone().sub(a).lerp(c.clone().sub(b), t).normalize();
    const out = new Vector3(1, 0, 0);
    const up = along.clone().cross(out).normalize();
    const half = width * 0.5 * Math.min(1, 0.45 + t * 1.2) * Math.sqrt(Math.max(0.02, 1 - t ** 6));
    for (const k of [-1, 0, 1]) {
      const p = center.clone().addScaledVector(up, k * half).addScaledVector(out, side * (k ? 0 : 0.006));
      position.push(p.x, p.y, p.z);
      const light = (k ? 1.05 : 0.8) * (0.75 + 0.4 * t);
      colors.push(base.r * light, base.g * light, base.b * light);
    }
    if (i === rows) continue;
    for (const k of [0, 1]) {
      const p = i * 3 + k;
      index.push(p, p + 1, p + 4, p, p + 4, p + 3);
    }
  }
  const front = geometryFrom(position, position.slice(), index, colors);
  front.computeVertexNormals();
  // The other face, with its own normals.
  const n = position.length / 3;
  const normal = [...front.getAttribute('normal').array];
  return geometryFrom(
    [...position, ...position],
    [...normal, ...normal.map((v) => -v)],
    [...index, ...index.map((_, i) => index[i - (i % 3) + (2 - (i % 3))] + n)],
    [...colors, ...colors]
  );
}

function tail(look: Plumage, rooster: boolean): BufferGeometry[] {
  const count = rooster ? 10 : 8;
  return Array.from({ length: count }, (_, i) => {
    const side = i % 2 ? 1 : -1;
    const rank = Math.floor(i / 2) / (count / 2 - 1);
    const x = side * (0.008 + rank * 0.022);
    const spread = side * (0.012 + rank * 0.05);
    const points: Point[] = rooster
      ? [[x, 0.375 - rank * 0.02, -0.17], [spread, 0.68 - rank * 0.16, -0.27 - rank * 0.02], [spread * 1.5, 0.4 - rank * 0.1, -0.47 + rank * 0.07]]
      : [[x, 0.37 - rank * 0.02, -0.17], [spread, 0.43 - rank * 0.04, -0.23], [spread * 1.4, 0.52 - rank * 0.08, -0.31 + rank * 0.01]];
    return plume(points, rooster ? 0.042 : 0.05, look.quill, side);
  });
}

/** Comb, face, eyes, beak and wattles, built around the middle of the head and then moved there. */
function face(clay: Clay, rooster: boolean): BufferGeometry[] {
  const place = new Matrix4().makeRotationX(NOD).setPosition(...HEAD);
  const loose: BufferGeometry[] = [
    limb([0, 0.002, 0.03], [0, -0.012, 0.074], 0.0145, 0.001, { sides: 7, segments: 3, bend: [0, 0.005, 0] }, BEAK),
    limb([0, -0.01, 0.028], [0, -0.015, 0.058], 0.01, 0.001, { sides: 6, segments: 1 }, '#b98530')
  ];
  const teeth = rooster ? 5 : 4;
  const size = rooster ? 1 : 0.55;
  loose.push(egg(0.005, 0.014 * size + 0.004, 0.036, RED, 6, 4).translate(0, 0.031, 0.006));
  for (let i = 0; i < teeth; i++) {
    const k = i / (teeth - 1);
    const height = size * (0.02 + 0.016 * Math.sin(Math.PI * (0.2 + k * 0.7)));
    loose.push(egg(0.0042, height, 0.0105, RED, 6, 4).rotateX(-0.75 * k + 0.2).translate(0, 0.036 + height * 0.55, 0.034 - k * 0.062));
  }
  for (const side of SIDES) {
    const drop = rooster ? 0.024 : 0.013;
    loose.push(egg(0.0055, drop, 0.011, RED, 6, 4).rotateZ(side * 0.12).translate(side * 0.01, -0.024 - drop * 0.7, 0.03));
  }
  const out = loose.map((g) => g.applyMatrix4(place));
  const forward = new Vector3(0, 0, 1).transformDirection(place);
  const middle = new Vector3(0, 0.004, 0.012).applyMatrix4(place);
  for (const side of SIDES) {
    const outwards = new Vector3(side, 0.1, 0.12).transformDirection(place);
    const spot = clay.patch(clay.cast(point(middle), point(outwards)), point(forward));
    const disc = (rx: number, ry: number, color: string, lift: number, x = 0, y = 0) =>
      out.push(stick(new CircleGeometry(1, 10).scale(rx, ry, 1).translate(x, side * -y, 0), spot, color, lift));
    // Bare red skin around a small, flat eye.
    disc(0.0185, 0.0125, '#bb3a2c', 0.0012);
    disc(0.0075, 0.007, '#e59a2c', 0.002);
    disc(0.0045, 0.0045, '#0d0806', 0.0027);
    disc(0.0014, 0.0014, '#ffffff', 0.0034, 0.0015, 0.0018);
  }
  return out;
}

function legs({ body }: Plumage): BufferGeometry[] {
  const rod = (from: Point, to: Point, r0: number, r1: number, sides = 5) =>
    limb(from, to, r0, r1, { sides, segments: 1, closed: r1 > 0.004 }, SHANK);
  return SIDES.flatMap((side, i) => {
    const x = side * 0.06;
    const z = side * 0.014;
    const heel: Point = [x, 0.016, z + 0.004];
    const toes = [-0.5, 0, 0.5].map((angle) => {
      const reach = angle ? 0.056 : 0.066;
      return rod(heel, [x + Math.sin(angle) * reach, 0.005, heel[2] + Math.cos(angle) * reach], 0.0085, 0.004, 4);
    });
    const thigh = limb([side * 0.054, 0.25, 0.004], [side * 0.058, 0.145, -0.012], 0.047, 0.015, { sides: 7, segments: 2, bend: [0, 0, 0.006] }, body);
    const parts = [thigh, rod([side * 0.058, 0.165, -0.012], heel, 0.0105, 0.0085, 5), ...toes, rod(heel, [x, 0.006, z - 0.032], 0.008, 0.003, 4)];
    return parts.map((part) => pin(part, LEGS + i));
  });
}

/** The neck bends in three places; everything behind it follows the trunk. */
function pull(_x: number, y: number, z: number): Pull {
  const { smoothstep } = MathUtils;
  const [dy, dz] = [HEAD[1] - FROM[1], HEAD[2] - FROM[2]];
  const t = ((y - FROM[1]) * dy + (z - FROM[2]) * dz) / (dy * dy + dz * dz);
  const neck = smoothstep(t, -0.25, 0.3) * smoothstep(z, -0.03, 0.06);
  const throat = smoothstep(t, 0.25, 0.7);
  const skull = smoothstep(t, 0.72, 0.95);
  return [
    [TRUNK, 1 - neck], [NECK, neck * (1 - throat)], [THROAT, neck * throat * (1 - skull)], [SKULL, neck * throat * skull]
  ];
}

function makeHen(feathers: Feathers): BufferGeometry {
  const look = PLUMAGE[feathers];
  const rooster = feathers === 'red';
  const clay = body(look, rooster);
  const rand = randomFrom(feathers.length * 7);
  const skin = clay.skin(
    [
      lines([-0.13, 0.045], [-0.04, 0.016], [0.04, 0.045], [0.13, 0]),
      lines([0.12, 0.042], [0.48, 0.016], [0.6, 0]),
      lines([-0.25, 0.045], [0.1, 0.017], [0.22, 0])
    ],
    undefined,
    0.012
  );
  return joined([
    ...[skin, ...coat(clay, look, rooster, rand)].map((part) => pin(part, pull)),
    ...[...SIDES.flatMap((side) => wing(look, side, rand)), ...tail(look, rooster)].map((part) => pin(part, TRUNK)),
    ...face(clay, rooster).map((part) => pin(part, SKULL)),
    ...legs(look)
  ]);
}

function pose(joints: readonly Bone[], { phase, gait, eat, time }: Mood): void {
  SIDES.forEach((_, i) => {
    const turn = phase + i * Math.PI;
    joints[LEGS + i].rotation.x = -0.5 * gait * Math.sin(turn);
    joints[LEGS + i].position.y += 0.025 * gait * Math.max(0, Math.cos(turn));
  });
  // A few quick pecks, then a look around.
  const round = (time * 0.32) % 1;
  const down = eat * MathUtils.smoothstep(round, 0, 0.08) * (1 - MathUtils.smoothstep(round, 0.62, 0.7));
  const peck = down * (0.88 + 0.12 * Math.sin(time * 15));
  const bob = 0.16 * gait * Math.sin(phase * 2);
  joints[TRUNK].rotation.x = 0.6 * peck;
  joints[NECK].rotation.x = 1.15 * peck + bob;
  joints[THROAT].rotation.x = 0.8 * peck;
  joints[SKULL].rotation.x = -0.95 * peck - bob;
  // Birds turn their heads in jerks.
  const look = Math.sin(Math.floor(time * 0.8) * 2.4);
  const last = Math.sin((Math.floor(time * 0.8) - 1) * 2.4);
  joints[SKULL].rotation.y = 0.6 * (1 - peck) * (1 - gait) * MathUtils.lerp(last, look, MathUtils.smoothstep((time * 0.8) % 1, 0, 0.12));
}

/** A hen, or a rooster when the feathers are red. */
export const henModel = (feathers: Feathers): AnimalModel => ({ shape: makeHen(feathers), joints: JOINTS, pose, steps: 16 });
