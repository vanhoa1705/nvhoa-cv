import { CatmullRomCurve3, Vector3 } from 'three';
import type { Road } from './layout';

export interface RoadPoint {
  x: number;
  z: number;
  /** Unit direction of travel. */
  dx: number;
  dz: number;
}

/** Evenly spaced points on the smooth line of a road. */
export function roadLine(road: Road): RoadPoint[] {
  const curve = new CatmullRomCurve3(road.points.map(({ x, z }) => new Vector3(x, 0, z)), false, 'centripetal');
  const count = Math.ceil(curve.getLength() * 1.5);
  return Array.from({ length: count + 1 }, (_, i) => {
    const p = curve.getPointAt(i / count);
    const t = curve.getTangentAt(i / count);
    return { x: p.x, z: p.z, dx: t.x, dz: t.z };
  });
}
