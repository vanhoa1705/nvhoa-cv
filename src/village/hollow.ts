/** The insides of buildings. They are empty shells, so the camera must never look at them from within. */
import { Vector3 } from 'three';
import type { Matrix4 } from 'three';

/** A box whose upper part narrows like a roof; a plain box when the top is as wide as the foot. */
export interface HollowShape {
  y: number;
  height: number;
  halfWidth: number;
  halfDepth: number;
  topHalfWidth: number;
  topHalfDepth: number;
}

export interface Hollow {
  /** From village space into the building's own axes. */
  toLocal: Matrix4;
  shape: HollowShape;
}

/** How steeply roofs curve: see `Builder.curvedRoof`. */
export const ROOF_CURVE = 1.55;
/** Room for the near edge of the picture, which would otherwise cut into the wall. */
const MARGIN = 0.4;
/** Distance between two tested points; no wall is thinner than this plus twice the margin. */
const STEP = 0.2;
/** Never closer to the visitor than this. */
const CLOSEST = 1.5;

const local = new Vector3();

function contains({ toLocal, shape }: Hollow, point: Vector3): boolean {
  const { x, y, z } = local.copy(point).applyMatrix4(toLocal);
  const beyond = (p: number, top: number, half: number) => {
    const out = Math.abs(p) - top - MARGIN;
    if (out <= 0) return 0;
    return half > top ? out / (half - top) : Infinity;
  };
  const t = Math.max(beyond(x, shape.topHalfWidth, shape.halfWidth), beyond(z, shape.topHalfDepth, shape.halfDepth));
  if (t > 1 || y < shape.y - MARGIN) return false;
  return y < shape.y + shape.height * (1 - t) ** ROOF_CURVE + MARGIN;
}

export const isInside = (hollows: readonly Hollow[], point: Vector3): boolean => hollows.some((h) => contains(h, point));

/** Moves `eye` straight towards `target` until it is out of every building; leaves it alone when it already is. */
export function pullOut(hollows: readonly Hollow[], eye: Vector3, target: Vector3): void {
  if (!isInside(hollows, eye)) return;
  const back = eye.clone().sub(target);
  const point = new Vector3();
  for (let distance = back.length() - STEP; distance >= CLOSEST; distance -= STEP) {
    point.copy(back).setLength(distance).add(target);
    if (isInside(hollows, point)) continue;
    eye.copy(point);
    return;
  }
}
