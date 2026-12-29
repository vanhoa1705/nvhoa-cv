/** Head of the visitor's figure: a round face with glasses, short hair and a khăn đóng. */
import {
  CircleGeometry, Color, Float32BufferAttribute, MathUtils, PlaneGeometry, Quaternion, Shape, ShapeGeometry, SphereGeometry,
  TorusGeometry, Vector3
} from 'three';
import type { BufferGeometry } from 'three';
import { SIDES, SKIN, egg, stick } from './character-shapes';
import type { Point2, SurfacePoint } from './character-shapes';
import { limb, paint } from './geometry';

const HAIR = '#33261f';
const INK = '#2a1a16';
const WHITE = '#ffffff';
const FRAME = '#6b4326';
const ROSY = '#ffc9cc';
/** Height of the middle of the head. */
const MIDDLE = 1.6;
/** Half the width and half the height of the head; half the depth. */
const RADIUS = 0.35;
const DEPTH = 0.345;
const EYE = { x: 0.13, y: -0.03 };
const FORWARD = new Vector3(0, 0, 1);

/** The skin seen from the middle of the head: `around` from the nose, `up` from the ears, both as angles. */
function skull(around: number, up: number): Vector3 {
  const down = Math.max(0, -Math.sin(up)) ** 2;
  const cheeks = 0.05 * Math.exp(-(((up + 0.42) / 0.28) ** 2));
  const width = 1 - 0.05 * down * (1.2 - 0.2 * Math.cos(around)) + cheeks;
  // Below the ears the outline is fuller than an egg, which gives a round chin instead of a point.
  const ring = Math.cos(up) ** (up < 0 ? 0.78 : 1);
  return new Vector3(
    Math.sin(around) * ring * RADIUS * width,
    MIDDLE + Math.sin(up) * RADIUS,
    Math.cos(around) * ring * DEPTH * (1 - 0.015 * down)
  );
}

function face(x: number, y: number): SurfacePoint {
  const around = x / RADIUS;
  const up = y / RADIUS;
  const e = 0.01;
  const across = skull(around + e, up).sub(skull(around - e, up));
  const along = skull(around, up + e).sub(skull(around, up - e));
  return { at: skull(around, up), normal: across.cross(along).normalize() };
}

function skin(): BufferGeometry {
  const g = new SphereGeometry(1, 36, 26);
  const position = g.getAttribute('position');
  const normals = g.getAttribute('normal');
  const base = new Color(SKIN);
  const rosy = new Color(ROSY);
  const color = new Color();
  const colors: number[] = [];
  for (let i = 0; i < position.count; i++) {
    // Stops just short of the poles, where a direction around the head means nothing.
    const up = MathUtils.clamp(Math.asin(MathUtils.clamp(position.getY(i), -1, 1)), -1.5, 1.5);
    const { at, normal } = face(Math.atan2(position.getX(i), position.getZ(i)) * RADIUS, up * RADIUS);
    position.setXYZ(i, at.x, at.y, at.z);
    normals.setXYZ(i, normal.x, normal.y, normal.z);
    // The meadow throws green light up at the chin; rosier skin there evens it out.
    color.copy(base).lerp(rosy, MathUtils.smoothstep(-normal.y, -0.1, 0.75));
    colors.push(color.r, color.g, color.b);
  }
  g.setAttribute('color', new Float32BufferAttribute(colors, 3));
  return g;
}

/** Brush stroke along a curve bent towards its middle point; thick in the middle, `taper` of that at the ends. */
function stroke([a, b, c]: readonly [Point2, Point2, Point2], width: number, taper: number): BufferGeometry {
  const steps = 10;
  const g = new PlaneGeometry(1, 1, steps, 1);
  const position = g.getAttribute('position');
  const curve = (t: number, i: 0 | 1) => (1 - t) ** 2 * a[i] + 2 * (1 - t) * t * b[i] + t * t * c[i];
  const speed = (t: number, i: 0 | 1) => (1 - t) * (b[i] - a[i]) + t * (c[i] - b[i]);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const half = (width / 2) * (taper + (1 - taper) * Math.sin(Math.PI * t));
    const length = Math.hypot(speed(t, 0), speed(t, 1));
    const dx = (-speed(t, 1) / length) * half;
    const dy = (speed(t, 0) / length) * half;
    position.setXY(i, curve(t, 0) + dx, curve(t, 1) + dy);
    position.setXY(i + steps + 1, curve(t, 0) - dx, curve(t, 1) - dy);
  }
  return g;
}

const oval = (rx: number, ry: number, x: number, y: number, color: string, lift: number) =>
  stick(new CircleGeometry(1, 30).scale(rx, ry, 1).translate(x, y, 0), face, color, lift);

/** A shape symmetric about x = 0, given by its right half: from the middle of the top edge around to the bottom. */
function smile(half: number, edge: number, sag: number, bottom: number, color: string, lift: number): BufferGeometry {
  const shape = new Shape();
  shape.moveTo(-half, edge);
  shape.quadraticCurveTo(0, edge + sag, half, edge);
  shape.quadraticCurveTo(half * 0.72, bottom * 0.97, 0, bottom);
  shape.quadraticCurveTo(-half * 0.72, bottom * 0.97, -half, edge);
  return stick(new ShapeGeometry(shape, 12).translate(0, -0.158, 0), face, color, lift);
}

function eye(side: number): BufferGeometry[] {
  const x = side * EYE.x;
  const { y } = EYE;
  /** `points` are relative to the eye, from the nose outwards. */
  const line = (points: readonly [Point2, Point2, Point2], width: number, color: string, lift: number, taper: number) => {
    const [a, b, c] = points.map(([px, py]): Point2 => [x + side * px, y + py]);
    // Drawn from left to right on both sides, so that the front of the stroke faces outwards.
    return stick(stroke(side > 0 ? [a, b, c] : [c, b, a], width, taper), face, color, lift);
  };
  return [
    oval(0.04, 0.05, x, y, INK, 0.004),
    oval(0.03, 0.026, x, y - 0.02, '#7a4727', 0.006),
    oval(0.014, 0.016, x + 0.012, y + 0.018, WHITE, 0.0085),
    oval(0.006, 0.006, x - 0.013, y - 0.024, WHITE, 0.0085),
    line([[-0.045, 0.026], [0, 0.078], [0.056, 0.026]], 0.017, INK, 0.01, 0.25),
    line([[-0.055, 0.112], [0.02, 0.15], [0.07, 0.1]], 0.026, HAIR, 0.006, 0.35)
  ];
}

function glasses(): BufferGeometry[] {
  const { at, normal } = face(EYE.x, EYE.y - 0.005);
  const y = at.y + 0.012;
  const wire = (from: Vector3, to: Vector3) =>
    limb([from.x, from.y, from.z], [to.x, to.y, to.z], 0.0065, 0.0065, { sides: 6, segments: 1, closed: true }, FRAME);
  const parts = [wire(new Vector3(0.074 - EYE.x, y, at.z + 0.034), new Vector3(EYE.x - 0.074, y, at.z + 0.034))];
  for (const side of SIDES) {
    const turn = new Quaternion().setFromUnitVectors(FORWARD, new Vector3(side * normal.x * 0.55, 0, normal.z).normalize());
    const rim = paint(new TorusGeometry(0.079, 0.0075, 6, 28), FRAME).applyQuaternion(turn);
    parts.push(rim.translate(side * at.x, at.y, at.z + 0.024));
    // The arms follow the temples to the ears.
    const beside = (around: number) => {
      const p = skull(side * around, -0.03);
      return new Vector3(p.x * 1.045, y, p.z * 1.045);
    };
    const way = [new Vector3(side * (EYE.x + 0.075), y, at.z - 0.008), beside(0.85), beside(1.15), beside(1.5)];
    for (let i = 1; i < way.length; i++) parts.push(wire(way[i - 1], way[i]));
  }
  return parts;
}

const PLEATS = 6;
const PLEAT_HEIGHT = 0.031;
const GOLD_PLEAT = 1;

function pleatColor(row: number): string {
  const pleat = Math.floor((row - 1) / 4);
  if (pleat >= PLEATS) return '#2a4675';
  if (pleat === GOLD_PLEAT) return '#e0b650';
  return pleat % 2 ? '#2c4a7c' : '#25406e';
}

/** Khăn đóng: overlapping pleats that rise to the chữ nhân peak above the forehead, closed by a soft crown. */
function turban(): BufferGeometry {
  const top = PLEATS * PLEAT_HEIGHT;
  const outline: Point2[] = [[0.3, 0]];
  for (let i = 0; i < PLEATS; i++) {
    const t = i / (PLEATS - 1);
    const r = 0.343 + 0.016 * Math.sin(Math.PI * (0.15 + t * 0.75)) - t * 0.012;
    const y = i * PLEAT_HEIGHT;
    outline.push([r + 0.002, y], [r + 0.017, y + 0.005], [r + 0.014, y + 0.02], [r + 0.004, y + PLEAT_HEIGHT - 0.001]);
  }
  outline.push(
    [0.325, top + 0.005], [0.305, top - 0.004], [0.29, top - 0.012], [0.27, top + 0.012], [0.22, top + 0.045],
    [0.15, top + 0.068], [0.07, top + 0.08], [0, top + 0.083]
  );
  const segments = 48;
  const rows = outline.length - 1;
  const g = new PlaneGeometry(1, 1, segments, rows);
  const position = g.getAttribute('position');
  const color = new Color();
  const colors: number[] = [];
  for (let i = 0; i < position.count; i++) {
    // The plane counts its rows from the top.
    const row = rows - Math.floor(i / (segments + 1));
    const angle = ((i % (segments + 1)) / segments) * Math.PI * 2;
    const [r, y] = outline[row];
    const fromFront = Math.min(angle, Math.PI * 2 - angle);
    const peak = Math.max(0, 1 - fromFront / 0.62) * (0.026 + 0.012 * Math.min(1, y / top)) * MathUtils.smoothstep(r, 0.24, 0.32);
    position.setXYZ(i, Math.sin(angle) * r, y + peak, Math.cos(angle) * r);
    color.set(pleatColor(row));
    colors.push(color.r, color.g, color.b);
  }
  g.setAttribute('color', new Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  const normals = g.getAttribute('normal');
  const sum = new Vector3();
  // Both ends of a row meet above the forehead: one shared normal hides the seam.
  for (let first = 0; first < position.count; first += segments + 1) {
    const last = first + segments;
    sum.fromBufferAttribute(normals, first).add(new Vector3().fromBufferAttribute(normals, last)).normalize();
    for (const i of [first, last]) normals.setXYZ(i, sum.x, sum.y, sum.z);
  }
  return g.scale(1, 1, 1.09).rotateX(-0.1).translate(0, MIDDLE + 0.145, -0.052);
}

export function head(): BufferGeometry[] {
  const nose = face(0, -0.1).at;
  const parts = [
    skin(),
    egg(0.024, 0.022, 0.026, '#fbbd98', 16, 12).translate(nose.x, nose.y, nose.z),
    smile(0.07, 0, -0.022, -0.077, '#8e2f2a', 0.004),
    smile(0.06, -0.004, -0.02, -0.036, '#fffaf2', 0.006),
    oval(0.028, 0.011, 0, -0.219, '#e8776a', 0.006),
    // Hair is a second egg pushed up and back, so that its edge always sinks into the skin.
    egg(RADIUS + 0.004, 0.335, 0.33, HAIR, 44, 32).rotateX(-0.25).translate(0, MIDDLE + 0.065, -0.085),
    ...glasses(),
    turban()
  ];
  for (const side of SIDES) {
    const ear = skull((side * Math.PI) / 2, -0.08);
    parts.push(
      ...eye(side),
      oval(0.047, 0.027, side * (EYE.x + 0.085), -0.125, '#ffae96', 0.003),
      egg(0.04, 0.066, 0.045, SKIN, 12, 8).translate(ear.x + side * 0.008, ear.y, 0),
      egg(0.018, 0.038, 0.022, '#f2a987', 8, 6).translate(ear.x + side * 0.034, ear.y, 0.018),
      egg(0.024, 0.13, 0.062, HAIR, 12, 10).rotateX(-0.2).translate(side * RADIUS * 0.955, MIDDLE + 0.07, 0.03)
    );
  }
  return parts;
}
