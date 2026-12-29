/** Shapes shared by the parts of the visitor's figure. */
import { SphereGeometry, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { paint } from './geometry';

export type Point2 = readonly [x: number, y: number];

export interface SurfacePoint {
  at: Vector3;
  normal: Vector3;
}
/** Turns flat coordinates, in metres, into a point on a rounded body. */
export type Surface = (x: number, y: number) => SurfacePoint;

export const SKIN = '#ffd2b3';
export const SIDES = [-1, 1] as const;

export function egg(rx: number, ry: number, rz: number, color: string, across = 14, along = 10): BufferGeometry {
  return paint(new SphereGeometry(1, across, along).scale(rx, ry, rz), color);
}

/** Presses a flat shape drawn in x and y onto a surface, so that it neither floats nor sinks from any side. */
export function stick(flat: BufferGeometry, surface: Surface, color: string, lift = 0.006): BufferGeometry {
  const position = flat.getAttribute('position');
  const normals = flat.getAttribute('normal');
  for (let i = 0; i < position.count; i++) {
    const { at, normal } = surface(position.getX(i), position.getY(i));
    at.addScaledVector(normal, lift);
    position.setXYZ(i, at.x, at.y, at.z);
    normals.setXYZ(i, normal.x, normal.y, normal.z);
  }
  return paint(flat, color);
}
