/** Body of the visitor's figure: áo dài, sleeves with hands, trousers and shoes. Every part is closed. */
import {
  CapsuleGeometry, CircleGeometry, CylinderGeometry, LatheGeometry, PlaneGeometry, Quaternion, RingGeometry, Shape,
  ShapeGeometry, Vector2, Vector3
} from 'three';
import type { BufferGeometry } from 'three';
import { SIDES, SKIN, egg, stick } from './character-shapes';
import type { Point2, Surface } from './character-shapes';
import { lathe, paint } from './geometry';

const ROBE = '#2f63a0';
const TRIM = '#e9bd55';
const MOTIF = '#6f9fd2';
const LINEN = '#f7f2e6';
const RIBBON = '#d0402f';
/** The body is this much thinner from front to back than from side to side. */
const FLAT = 0.8;

const BODICE: readonly Point2[] = [
  [0, 0.7], [0.3, 0.7], [0.292, 0.78], [0.27, 0.9], [0.262, 1], [0.25, 1.08], [0.21, 1.15], [0.14, 1.2], [0, 1.21]
];
const SKIRT: readonly Point2[] = [[0.43, 0.27], [0.405, 0.38], [0.365, 0.52], [0.325, 0.66], [0.298, 0.78]];
/** Outline of the whole robe, for placing embroidery. */
const OUTLINE: readonly Point2[] = [...SKIRT, [0.27, 0.9], [0.262, 1], [0.25, 1.08], [0.21, 1.15]];
/** Half of the angle one skirt panel covers; the rest is the slit. */
const PANEL_HALF = 1.36;
const PANEL_THICKNESS = 0.028;
/** Where the panels swing. */
export const HIP = 0.76;

function radiusAt(y: number): number {
  const above = OUTLINE.findIndex(([, height]) => height >= y);
  if (above < 0) return OUTLINE[OUTLINE.length - 1][0];
  const [r1, y1] = OUTLINE[above];
  const [r0, y0] = OUTLINE[Math.max(0, above - 1)];
  return y1 === y0 ? r1 : r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
}

/** The robe around the direction `middle` (0 is the front) and the height `base`. */
const robe =
  (middle: number, base: number): Surface =>
  (x, up) => {
    const y = base + up;
    const r = radiusAt(y);
    const angle = middle + x / r;
    const slope = (radiusAt(y + 0.02) - radiusAt(y - 0.02)) / 0.04;
    return {
      at: new Vector3(Math.sin(angle) * r, y, Math.cos(angle) * r * FLAT),
      normal: new Vector3(Math.sin(angle) * FLAT, -slope * FLAT, Math.cos(angle)).normalize()
    };
  };

/** Round brocade medallion. */
function medallion(on: Surface, x: number): BufferGeometry[] {
  const petals = [1, 3, 5, 7].map((i) =>
    new CircleGeometry(0.016, 6).translate(0.021, 0, 0).rotateZ((i * Math.PI) / 4)
  );
  return [new RingGeometry(0.046, 0.056, 18), ...petals].map((g) => stick(g.translate(x, 0, 0), on, MOTIF));
}

/** Front (`middle` 0) or back (`middle` π) panel of the skirt, hanging from the hip at the origin. */
export function skirtPanel(middle: number): BufferGeometry[] {
  const inside = SKIRT.map(([r, y]): Point2 => [r - PANEL_THICKNESS, y]).reverse();
  const loop = [...SKIRT, ...inside];
  const profile = [...loop, SKIRT[0]].map(([r, y]) => new Vector2(r, y));
  const parts = [paint(new LatheGeometry(profile, 20, middle - PANEL_HALF, PANEL_HALF * 2), ROBE)];
  for (const end of SIDES) {
    const edge = new ShapeGeometry(new Shape(loop.map(([r, y]) => new Vector2(-end * r, y))));
    parts.push(paint(edge.rotateY(middle + end * (PANEL_HALF + Math.PI / 2)), ROBE));
  }
  for (const part of parts) part.scale(1, 1, FLAT);
  for (const [y, height] of [[0.305, 0.035], [0.345, 0.01]]) {
    parts.push(stick(new PlaneGeometry(PANEL_HALF * 0.8, height, 28, 1), robe(middle, y), TRIM));
  }
  for (const [x, y] of [[-0.2, 0.5], [0.2, 0.5], [0, 0.62]]) parts.push(...medallion(robe(middle, y), x));
  return parts.map((part) => part.translate(0, -HIP, 0));
}

export function torso(): BufferGeometry[] {
  const collar: readonly Point2[] = [[0, 1.14], [0.158, 1.14], [0.15, 1.2], [0.138, 1.265], [0.126, 1.268], [0, 1.268]];
  const lining: readonly Point2[] = [[0, 1.25], [0.122, 1.25], [0.124, 1.283], [0, 1.283]];
  const front = robe(0, 0);
  const parts = [
    lathe(BODICE, 28, ROBE).scale(1, 1, FLAT),
    lathe(collar, 32, ROBE).scale(1, 1, 0.9),
    lathe(lining, 28, LINEN).scale(1, 1, 0.9),
    paint(new CylinderGeometry(0.1, 0.1, 0.2, 20).translate(0, 1.3, 0), SKIN),
    ...medallion(robe(0, 0.92), -0.09),
    ...medallion(robe(Math.PI, 0.95), 0)
  ];
  // The flap runs from the collar over to one side and down.
  const flap: readonly Point2[] = [[0.02, 1.15], [0.09, 1.1], [0.15, 1.04], [0.17, 0.96], [0.17, 0.86], [0.17, 0.76]];
  for (let i = 1; i < flap.length; i++) {
    const [x0, y0] = flap[i - 1];
    const [x1, y1] = flap[i];
    const strip = new PlaneGeometry(Math.hypot(x1 - x0, y1 - y0) + 0.008, 0.013, 3, 1)
      .rotateZ(Math.atan2(y1 - y0, x1 - x0))
      .translate((x0 + x1) / 2, (y0 + y1) / 2, 0);
    parts.push(stick(strip, front, TRIM));
  }
  for (const [x, y] of [[0.035, 1.14], [0.15, 1.04], [0.17, 0.92], [0.17, 0.8]]) {
    const { at, normal } = front(x, y);
    at.addScaledVector(normal, 0.008);
    parts.push(egg(0.02, 0.02, 0.02, TRIM, 12, 8).translate(at.x, at.y, at.z));
  }
  return parts;
}

/** The CV: a rolled paper with a red ribbon. */
function scroll(): BufferGeometry[] {
  const roll = (r: number, length: number, color: string) => paint(new CylinderGeometry(r, r, length, 20), color);
  return [
    roll(0.047, 0.42, '#fbeecb'),
    roll(0.028, 0.424, '#d9bd85'),
    roll(0.051, 0.05, RIBBON).translate(0, 0.075, 0),
    egg(0.022, 0.022, 0.02, RIBBON, 10, 8).translate(0, 0.075, 0.055)
  ].map((part) => part.rotateZ(Math.PI / 2 - 0.25).translate(0, -0.41, 0.085));
}

/** Sleeve and hand, hanging from the shoulder at the origin. The arm on side 1 carries the CV. */
export function arm(side: number): BufferGeometry[] {
  const holding = side === 1;
  const sleeve: readonly Point2[] = [
    [0, -0.33], [0.115, -0.35], [0.132, -0.366], [0.138, -0.36], [0.112, -0.22], [0.1, -0.1], [0.098, 0], [0.085, 0.045],
    [0.05, 0.08], [0, 0.09]
  ];
  const parts = [
    lathe(sleeve, 26, ROBE),
    lathe([[0.139, -0.354], [0.1425, -0.352], [0.1315, -0.31], [0.128, -0.31]], 26, TRIM),
    egg(0.072, 0.08, 0.066, SKIN).translate(0, -0.4, 0.01),
    egg(0.026, 0.045, 0.028, SKIN, 10, 8).translate(-side * 0.045, -0.385, 0.052),
    ...(holding ? scroll() : [])
  ];
  const direction = new Vector3(side * 0.52, -1, holding ? 0.42 : 0.12).normalize();
  const turn = new Quaternion().setFromUnitVectors(new Vector3(0, -1, 0), direction);
  return parts.map((part) => part.applyQuaternion(turn));
}

/** Trouser leg and shoe, hanging from the hip at the origin. */
export function leg(): BufferGeometry[] {
  const shoe = (radius: number, length: number, height: number, color: string) =>
    paint(new CapsuleGeometry(radius, length, 4, 14).rotateX(Math.PI / 2).scale(1, height, 1), color);
  return [
    lathe([[0, -0.4], [0.098, -0.4], [0.104, -0.385], [0.1, -0.2], [0.095, 0.05], [0, 0.07]], 22, LINEN),
    shoe(0.085, 0.12, 0.75, '#5a3626').translate(0, -0.425, 0.055),
    shoe(0.09, 0.125, 0.24, '#e8d6ae').translate(0, -0.475, 0.055)
  ];
}
