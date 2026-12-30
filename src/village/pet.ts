/** What dogs and cats share: skeleton, legs, eyes, the walk, and how they sit down. They look towards +Z. */
import { CatmullRomCurve3, CircleGeometry, Color, MathUtils, Vector3 } from 'three';
import type { Bone, BufferGeometry } from 'three';
import type { Joint, Mood, Pull } from './animal-rig';
import { egg, SIDES, stick } from './character-shapes';
import type { Clay } from './clay';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { sweep } from './geometry';
import type { Point } from './geometry';

type Radii = readonly [number, number, number];

/** Measures of the right side, standing; x is mirrored for the left. */
export interface Build {
  shoulder: Point;
  elbow: Point;
  wrist: Point;
  hip: Point;
  knee: Point;
  hock: Point;
  /** Middle of the paws. */
  frontPaw: Point;
  hindPaw: Point;
  /** Thickness at shoulder, elbow and wrist, and at hip, knee and hock. */
  front: Radii;
  hind: Radii;
  paw: Point;
  neck: readonly [from: Point, to: Point];
  /** Three joints of the tail, from the root on. */
  tail: readonly [Point, Point, Point];
  /** Below the first height a leg is all leg, above the second all trunk. */
  frontFade: readonly [number, number];
  hindFade: readonly [number, number];
  /** Angle of the back while it sits. */
  lean: number;
}

const [TRUNK, NECK, HEAD] = [0, 1, 2];
export const SKULL = HEAD;
const TAIL = 3;
const [UPPER, LOWER, THIGH, SHANK, FOOT] = [6, 8, 10, 12, 14];

const mirrored = ([x, y, z]: Point, side: number): Point => [side * x, y, z];

export function jointsOf({ shoulder, elbow, hip, knee, hock, neck, tail }: Build): Joint[] {
  const pair = (at: Point, parent?: number, step = 1): Joint[] =>
    SIDES.map((side, i) => ({ at: mirrored(at, side), parent: parent === undefined ? undefined : parent + i * step }));
  return [
    // The trunk turns around the shoulders, so the front legs stay put while the rear goes down.
    { at: [0, shoulder[1], shoulder[2]] },
    { at: neck[0], parent: TRUNK },
    { at: neck[1], parent: NECK },
    ...tail.map((at, i): Joint => ({ at, parent: i ? TAIL + i - 1 : TRUNK })),
    ...pair(shoulder),
    ...pair(elbow, UPPER),
    ...pair(hip, TRUNK, 0),
    ...pair(knee, THIGH),
    ...pair(hock, SHANK)
  ];
}

export function addLegs(clay: Clay, build: Build, color: string): void {
  const { shoulder, elbow, wrist, hip, knee, hock, frontPaw, hindPaw, front, hind, paw } = build;
  for (const side of SIDES) {
    const bone = (from: Point, to: Point, r0: number, r1: number) =>
      clay.bone(mirrored(from, side), mirrored(to, side), r0, r1, color, r1 * 0.9);
    bone(shoulder, elbow, front[0], front[1]);
    bone(elbow, wrist, front[1] * 0.92, front[2]);
    bone(wrist, frontPaw, front[2], front[2] * 0.95);
    bone(hip, knee, hind[0], hind[1]);
    bone(knee, hock, hind[1] * 0.95, hind[2]);
    bone(hock, hindPaw, hind[2], hind[2] * 0.95);
    for (const [x, y, z] of [frontPaw, hindPaw]) clay.egg([side * x, y, z + paw[2] * 0.35], paw, color, paw[1] * 0.7);
  }
}

/** Which joints move the skin at a place. */
export function pullOf(build: Build): (x: number, y: number, z: number) => Pull {
  const { smoothstep, clamp } = MathUtils;
  const { elbow, knee, hock, shoulder, hip, neck: [from, to], frontFade, hindFade } = build;
  const middle = (shoulder[2] + hip[2]) / 2;
  const [ny, nz] = [to[1] - from[1], to[2] - from[2]];
  return (x, y, z) => {
    const i = x < 0 ? 0 : 1;
    const hind = z < middle;
    const [low, high] = hind ? hindFade : frontFade;
    const apart = Math.max(smoothstep(Math.abs(x), hip[0] * 0.25, hip[0] * 0.8), 1 - smoothstep(y, low * 0.85, low));
    // The belly between the legs belongs to the trunk.
    const reach = Math.abs(middle - (hind ? hip : shoulder)[2]);
    const beside = smoothstep(Math.abs(z - middle), reach * 0.3, reach * 0.75);
    const leg = (1 - smoothstep(y, low, high)) * apart * beside;
    const soft = knee[1] * 0.14;
    if (hind) {
      const foot = 1 - smoothstep(y, hock[1] - soft * 0.6, hock[1] + soft);
      const shank = (1 - foot) * (1 - smoothstep(y, knee[1] - soft, knee[1] + soft));
      return [[THIGH + i, leg * (1 - foot - shank)], [SHANK + i, leg * shank], [FOOT + i, leg * foot], [TRUNK, 1 - leg]];
    }
    const lower = 1 - smoothstep(y, elbow[1] - soft, elbow[1] + soft);
    if (leg > 0.001) return [[UPPER + i, leg * (1 - lower)], [LOWER + i, leg * lower], [TRUNK, 1 - leg]];
    const along = clamp(((y - from[1]) * ny + (z - from[2]) * nz) / (ny * ny + nz * nz), -1, 2);
    const head = smoothstep(along, 0.55, 1);
    const neck = (1 - head) * smoothstep(along, -0.25, 0.45);
    return [[HEAD, head], [NECK, neck], [TRUNK, 1 - head - neck]];
  };
}

/** A tail through these points with a round tip; `tint` gives the colour from root (0) to tip (1). */
export function tailThrough(points: readonly Point[], r0: number, r1: number, tint: (t: number) => Color): BufferGeometry {
  const steps = 26;
  const places = new CatmullRomCurve3(points.map((p) => new Vector3(...p))).getPoints(steps);
  const rod = sweep(places.map(({ x, y, z }): Point => [x, y, z]), r0, r1, 7, '#ffffff');
  const { x, y, z } = places[steps];
  const g = mergeGeometries([rod, egg(r1, r1, r1, '#ffffff', 7, 5).translate(x, y, z)].map((part) => part.deleteAttribute('uv')));
  const [position, colors, at] = [g.getAttribute('position'), g.getAttribute('color'), new Vector3()];
  for (let i = 0; i < colors.count; i++) {
    at.fromBufferAttribute(position, i);
    let row = 0;
    for (let k = 1; k <= steps; k++) if (at.distanceTo(places[k]) < at.distanceTo(places[row])) row = k;
    const c = tint(row / steps);
    colors.setXYZ(i, c.r, c.g, c.b);
  }
  return g;
}

/** Shares of the three tail joints. */
export function tailPull({ tail }: Build): (x: number, y: number, z: number) => Pull {
  return (x, y, z) => {
    const near = tail.map(([jx, jy, jz], i) => {
      const next = tail[i + 1];
      const mid = next ? [(jx + next[0]) / 2, (jy + next[1]) / 2, (jz + next[2]) / 2] : [jx, jy, jz];
      return 1 / (Math.hypot(x - mid[0], y - mid[1], z - mid[2]) ** 3 + 1e-7);
    });
    const sum = near[0] + near[1] + near[2];
    return near.map((share, i) => [TAIL + i, share / sum] as const);
  };
}

/** Angles of thigh, shank and foot, each added to the one before, that put the foot flat beside the seat. */
function sitting({ shoulder, hip, knee, hock, hindPaw, lean }: Build): readonly [number, number, number] {
  // Directions as angles around X, from straight up towards +Z.
  const angle = (a: readonly number[], b: readonly number[]) => Math.atan2(b[2] - a[2], b[1] - a[1]);
  const length = (a: readonly number[], b: readonly number[]) => Math.hypot(b[1] - a[1], b[2] - a[2]);
  const [y, z] = [hip[1] - shoulder[1], hip[2] - shoulder[2]];
  const seat = [0, shoulder[1] + y * Math.cos(-lean) - z * Math.sin(-lean), shoulder[2] + y * Math.sin(-lean) + z * Math.cos(-lean)];
  const [thigh, shank] = [length(hip, knee), length(knee, hock)];
  const heel = [0, hindPaw[1] * 1.15, seat[2] - thigh * 0.45];
  const way = MathUtils.clamp(length(seat, heel), Math.abs(thigh - shank) * 1.02, thigh + shank);
  const open = Math.acos(MathUtils.clamp((thigh * thigh + way * way - shank * shank) / (2 * thigh * way), -1, 1));
  const thighTo = angle(seat, heel) - open;
  // Of the two ways to bend the leg, the one with the knee in front.
  const thighAlt = angle(seat, heel) + open;
  const best = Math.sin(thighTo) > Math.sin(thighAlt) ? thighTo : thighAlt;
  const top = [0, seat[1] + Math.cos(best) * thigh, seat[2] + Math.sin(best) * thigh];
  const near = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
  const turnThigh = near(best - angle(hip, knee));
  const turnShank = near(angle(top, heel) - angle(knee, hock));
  const turnFoot = near(Math.PI / 2 - angle(hock, hindPaw));
  return [near(turnThigh + lean), near(turnShank - turnThigh), near(turnFoot - turnShank)];
}

/** When each leg swings, as a share of the round: left and right in front, left and right behind. */
const BEAT = [0, 0.5, 0.75, 0.25];

/** Walks, stands or, when `eat` is 1, sits and looks around. The tail is left to the animal. */
export function poser(build: Build, tail: (joints: readonly Bone[], mood: Mood) => void): (joints: readonly Bone[], mood: Mood) => void {
  const [thigh, shank, foot] = sitting(build);
  const { lean } = build;
  return (joints, mood) => {
    const { phase, gait, time } = mood;
    const sit = mood.eat * (1 - gait);
    SIDES.forEach((_, i) => {
      const front = phase + BEAT[i] * Math.PI * 2;
      const hind = phase + BEAT[2 + i] * Math.PI * 2;
      // A paw leaves the ground only on its way forward.
      const [liftFront, liftHind] = [Math.max(0, Math.cos(front)), Math.max(0, Math.cos(hind))];
      joints[UPPER + i].rotation.x = gait * (-0.42 * Math.sin(front) - 0.25 * liftFront);
      joints[LOWER + i].rotation.x = gait * 0.75 * liftFront;
      joints[THIGH + i].rotation.x = gait * (-0.4 * Math.sin(hind) - 0.2 * liftHind) + sit * thigh;
      joints[SHANK + i].rotation.x = gait * 0.6 * liftHind + sit * shank;
      joints[FOOT + i].rotation.x = gait * -0.3 * liftHind + sit * foot;
    });
    joints[TRUNK].rotation.x = -lean * sit;
    const look = 0.55 * Math.sin(time * 0.5) * MathUtils.smoothstep(Math.abs(Math.sin(time * 0.23)), 0.2, 0.6) * (1 - 0.8 * gait);
    joints[NECK].rotation.x = 0.42 * lean * sit + 0.05 * gait * Math.sin(phase * 2);
    joints[NECK].rotation.y = 0.4 * look;
    joints[HEAD].rotation.x = 0.55 * lean * sit + 0.04 * Math.sin(time * 0.7);
    joints[HEAD].rotation.y = 0.6 * look;
    joints[HEAD].rotation.z = 0.12 * Math.sin(time * 0.37) * (1 - gait);
    tail(joints.slice(TAIL, UPPER), { ...mood, eat: sit });
  };
}

/** Mixes another colour into fur of the colour `fur`, but keeps the shade of the folds. */
export function dyer(fur: string): (color: Color, tone: Color, share: number) => void {
  const plain = new Color(fur).g;
  const mixed = new Color();
  return (color, tone, share) => {
    if (share <= 0) return;
    color.lerp(mixed.copy(tone).multiplyScalar(Math.min(1, color.g / plain)), share);
  };
}

export interface EyeStyle {
  /** From where inside the head, and which way, the eye looks out; for the right eye. */
  from: Point;
  towards: Point;
  size: number;
  iris: string;
  rim: string;
  /** Width of the pupil as a share of the iris; cats have slits. */
  pupil: number;
  /** How far the outer corner is raised. */
  slant: number;
}

/** Flat eye lying in the skin: rim, iris, pupil and a spark of light. */
export function eye(clay: Clay, side: number, { from, towards, size, iris, rim, pupil, slant }: EyeStyle): BufferGeometry[] {
  const spot = clay.patch(clay.cast(mirrored(from, side), mirrored(towards, side)), [side, slant, 0]);
  // Seen from outside, y runs to the left of x: up on one side, down on the other.
  const disc = (rx: number, ry: number, color: string, lift: number, x = 0, y = 0) =>
    stick(new CircleGeometry(size, 14).scale(rx, ry, 1).translate(x * size, side * y * size, 0), spot, color, lift * size);
  return [
    disc(1.28, 1, rim, 0.05),
    disc(0.95, 0.8, iris, 0.12),
    disc(0.8 * pupil, 0.76, '#0a0706', 0.19),
    disc(0.2, 0.2, '#fbf7ee', 0.26, side * 0.28, 0.32)
  ];
}
