/** Carved and turned things that dress the village. Each stands on the origin of the builder it gets. */
import { CircleGeometry, ExtrudeGeometry, Shape } from 'three';
import { DARK_WOOD, GOLD, PALE_STONE } from './builder';
import type { Builder } from './builder';
import { egg } from './character-shapes';
import { lathe, paint, smoothLathe } from './geometry';
import type { Point } from './geometry';

const SIDES = [-1, 1] as const;
const JADE = '#5f8f86';
const DARK_JADE = '#47736b';
export const LANTERN = '#e0412a';

/** Silk lantern: a ribbed body that glows in the middle, gold caps and a tassel. Hangs around its middle. */
export function lantern(b: Builder, color: string): void {
  const ribs = 8;
  const body = smoothLathe([[0.08, -0.17], [0.17, -0.12], [0.215, 0], [0.17, 0.12], [0.08, 0.17]], 16, 8);
  const lit = (x: number, y: number, z: number) => {
    const rib = Math.abs(Math.sin((Math.atan2(z, x) * ribs) / 2));
    return (0.72 + 0.28 * Math.sqrt(rib)) * (1.25 - Math.abs(y) * 2.4);
  };
  const cap = lathe([[0, 0], [0.095, 0], [0.105, 0.025], [0.07, 0.05], [0, 0.055]], 10, GOLD);
  b.add(
    paint(body, color, lit),
    cap.clone().translate(0, 0.155, 0),
    cap.rotateX(Math.PI).translate(0, -0.155, 0),
    egg(0.035, 0.035, 0.035, GOLD, 8, 6).translate(0, -0.235, 0)
  );
  b.rod([0, -0.25, 0], [0, -0.46, 0], 0.018, '#e8b23c', 0.04, 7);
  b.box(0.015, 0.35, 0.015, DARK_WOOD, 0, 0.2, 0);
}

/** Lotus bud on a small neck, the usual end of a stone post. */
export function lotusBud(b: Builder, size: number): void {
  const bud = smoothLathe([[0.5, 0], [0.62, 0.14], [0.42, 0.28], [0.8, 0.62], [0.92, 1], [0.66, 1.5], [0.2, 1.95], [0, 2.1]], 14, 14);
  const petals = (x: number, y: number, z: number) => (y > 0.35 ? 0.84 + 0.18 * Math.abs(Math.sin(Math.atan2(z, x) * 3)) : 0.92);
  b.add(paint(bud, PALE_STONE, petals).scale(size, size, size));
}

/** Incense urn on three feet with two handles and burning sticks. */
export function urn(b: Builder): void {
  const glaze = '#6f8f86';
  const bowl = smoothLathe([[0.2, 0.16], [0.34, 0.2], [0.49, 0.42], [0.5, 0.62], [0.4, 0.76], [0.43, 0.86], [0.52, 0.9]], 22, 14);
  b.add(
    paint(bowl, glaze, (_x, y) => 0.82 + y * 0.3),
    lathe([[0.52, 0.9], [0.52, 0.94], [0.45, 0.94], [0.44, 0.8]], 22, '#84a79d'),
    lathe([[0.505, 0.5], [0.515, 0.52], [0.515, 0.55], [0.505, 0.57]], 22, GOLD),
    paint(new CircleGeometry(0.45, 20), '#b9a27a').rotateX(-Math.PI / 2).translate(0, 0.84, 0)
  );
  for (let i = 0; i < 3; i++) {
    const angle = (i * Math.PI * 2) / 3;
    const at = (r: number, y: number): Point => [Math.sin(angle) * r, y, Math.cos(angle) * r];
    b.tube([at(0.24, 0.3), at(0.36, 0.16), at(0.34, 0)], 0.09, glaze, 0.06);
  }
  for (const side of SIDES) {
    b.tube([[side * 0.44, 0.72, 0], [side * 0.64, 0.78, 0], [side * 0.66, 1.02, 0], [side * 0.5, 1.04, 0]], 0.04, glaze);
  }
  for (const [x, z] of [[-0.09, 0.02], [0, -0.05], [0.08, 0.05]]) {
    b.rod([x, 0.82, z], [x * 1.5, 1.32, z * 1.5], 0.012, '#c9622f', 0.012, 5);
    b.add(egg(0.018, 0.018, 0.018, '#ffb347', 6, 5).translate(x * 1.5, 1.33, z * 1.5));
  }
}

/** Glazed water jar with a pale rim. */
export function jar(b: Builder): void {
  const body = smoothLathe([[0.2, 0], [0.33, 0.16], [0.385, 0.38], [0.33, 0.56], [0.235, 0.66]], 18, 12);
  b.add(
    paint(body, '#8a4a2e', (_x, y) => (y > 0.42 ? 0.78 : 1.02)),
    lathe([[0.235, 0.66], [0.285, 0.69], [0.285, 0.72], [0.22, 0.725], [0.205, 0.62], [0, 0.6]], 18, '#a5623e')
  );
}

/** Stele of the laureates, as in the Temple of Literature: a rounded slab carried by a stone turtle facing +Z. */
export function turtleStele(b: Builder): void {
  const shade = '#9d9487';
  const slab = new Shape();
  slab.moveTo(-0.48, 0);
  slab.lineTo(0.48, 0);
  slab.lineTo(0.48, 1.45);
  slab.absarc(0, 1.45, 0.48, 0, Math.PI, false);
  const stone = new ExtrudeGeometry(slab, { depth: 0.2, curveSegments: 12, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1 });
  stone.clearGroups();
  b.add(paint(stone.translate(0, 0.42, -0.18), '#b5ac9f'));
  for (let line = 0; line < 6; line++) b.box(0.05, 1, 0.02, '#6b6459', -0.3 + line * 0.12, 0.72, 0.045);
  b.add(
    paint(new CircleGeometry(0.2, 18), '#8c8375').translate(0, 1.98, 0.056),
    paint(new CircleGeometry(0.13, 18), '#c9bfae').translate(0, 1.98, 0.06),
    egg(0.72, 0.28, 0.86, shade, 18, 12).translate(0, 0.28, 0),
    lathe([[0.7, 0.1], [0.77, 0.16], [0.7, 0.24]], 20, '#8a8174').scale(1, 1, 1.18),
    egg(0.18, 0.17, 0.24, shade, 12, 9).translate(0, 0.36, 1.1)
  );
  b.tube([[0, 0.2, 0.7], [0, 0.26, 0.92], [0, 0.36, 1.08]], 0.16, shade, 0.13);
  for (const side of SIDES) {
    b.add(egg(0.03, 0.035, 0.03, '#3f3a34', 7, 5).translate(side * 0.13, 0.42, 1.24));
    for (const z of [-0.55, 0.58]) b.add(egg(0.2, 0.11, 0.26, shade, 10, 7).translate(side * 0.66, 0.1, z));
  }
}

/** Anvil on a stump, with the hammer lying on it. */
export function anvil(b: Builder): void {
  const iron = '#4b535b';
  b.rod([0, 0, 0], [0, 0.5, 0], 0.32, '#7c4526', 0.27, 12);
  b.add(paint(new CircleGeometry(0.27, 12), '#c4935e').rotateX(-Math.PI / 2).translate(0, 0.505, 0));
  b.box(0.42, 0.08, 0.3, iron, 0, 0.5, 0);
  b.box(0.2, 0.1, 0.2, iron, 0, 0.57, 0);
  b.box(0.52, 0.14, 0.27, iron, 0.02, 0.66, 0);
  b.rod([-0.22, 0.74, 0], [-0.56, 0.77, 0], 0.075, iron, 0.015, 9);
  b.box(0.13, 0.13, 0.28, '#6a737c', 0.1, 0.8, -0.02);
  b.rod([0.1, 0.87, 0.05], [0.22, 0.83, 0.62], 0.028, '#a0653c', 0.032, 7);
}

/** Big drum on its cradle, lying along X. */
export function drum(b: Builder): void {
  const barrel = smoothLathe([[0.42, -0.6], [0.52, -0.32], [0.56, 0], [0.52, 0.32], [0.42, 0.6]], 22, 12);
  b.add(paint(barrel, '#b5382a', (x, _y, z) => 0.9 + 0.12 * Math.abs(Math.sin(Math.atan2(z, x) * 6))).rotateZ(Math.PI / 2));
  for (const side of SIDES) {
    b.add(
      lathe([[0.42, 0], [0.455, 0.01], [0.455, 0.06], [0.42, 0.07]], 22, GOLD).rotateZ(-Math.PI / 2).translate(side * 0.56 - 0.035, 0, 0),
      paint(new CircleGeometry(0.43, 22), '#f1dfb8').rotateY((side * Math.PI) / 2).translate(side * 0.603, 0, 0),
      paint(new CircleGeometry(0.17, 16), '#d9b98a').rotateY((side * Math.PI) / 2).translate(side * 0.606, 0, 0)
    );
    b.rod([side * 0.34, -1.3, -0.5], [side * 0.34, -0.36, 0.42], 0.05, DARK_WOOD);
    b.rod([side * 0.34, -1.3, 0.5], [side * 0.34, -0.36, -0.42], 0.05, DARK_WOOD);
  }
}

/** Dragon along the ridge of a roof, looking at the middle; `side` tells which half it lies on. */
export function ridgeDragon(b: Builder, side: number, half: number): void {
  const joints = 20;
  const body: Point[] = Array.from({ length: joints + 1 }, (_, i) => {
    const t = i / joints;
    return [side * (half - t * (half - 0.72)), 0.12 + 0.2 * Math.sin(t * 11) + t * 0.28, 0];
  });
  b.tube(body, 0.04, JADE, 0.115, 9);
  for (let i = 2; i < joints; i++) {
    b.box(0.07, 0.13, 0.025, GOLD, body[i][0], body[i][1] + 0.07, 0, { rz: side * 0.5 });
  }
  const [x, y] = body[joints];
  /** Forwards, towards the pearl. */
  const f = -side;
  b.add(
    egg(0.17, 0.14, 0.13, JADE, 14, 10).translate(x + f * 0.06, y + 0.08, 0),
    egg(0.13, 0.065, 0.095, JADE, 12, 8).translate(x + f * 0.22, y + 0.09, 0),
    egg(0.1, 0.035, 0.075, DARK_JADE, 10, 6).translate(x + f * 0.19, y - 0.01, 0),
    egg(0.12, 0.13, 0.17, GOLD, 10, 7).translate(x - f * 0.09, y + 0.06, 0)
  );
  for (const z of SIDES) {
    b.add(egg(0.03, 0.035, 0.025, '#fff3d0', 7, 5).translate(x + f * 0.14, y + 0.17, z * 0.09));
    b.tube([[x, y + 0.18, z * 0.06], [x - f * 0.12, y + 0.33, z * 0.1], [x - f * 0.3, y + 0.38, z * 0.12]], 0.028, GOLD, 0.008);
    b.tube([[x + f * 0.32, y + 0.09, z * 0.07], [x + f * 0.4, y + 0.16, z * 0.15], [x + f * 0.34, y + 0.25, z * 0.2]], 0.012, GOLD, 0.005);
  }
}

/** Burning pearl between two dragons. */
export function pearl(b: Builder): void {
  b.add(egg(0.2, 0.2, 0.2, '#f0bc45', 18, 12).translate(0, 0.5, 0));
  for (const [x, height] of [[-0.17, 0.3], [0, 0.44], [0.17, 0.3]]) {
    b.tube([[x, 0.6, 0], [x * 1.5, 0.6 + height * 0.55, 0], [x * 0.9, 0.6 + height, 0]], 0.055, '#d8552a', 0.006);
  }
  b.box(0.12, 0.3, 0.12, '#d8cbb0', 0, 0.05, 0);
}

/** Straw stacked around a pole, tied with a band. */
export function strawStack(b: Builder): void {
  const layers = 13;
  const outline = Array.from({ length: layers + 1 }, (_, i): readonly [number, number] => {
    const t = i / layers;
    return [Math.max(0.09, 1.12 * Math.sqrt(1 - t) * (1 + 0.28 * t)), t * 2.5];
  });
  const straw = (x: number, y: number, z: number) =>
    0.86 + 0.13 * Math.sin(Math.atan2(z, x) * 23 + y * 7) + 0.09 * Math.sin(y * 21);
  b.add(paint(lathe(outline, 40), '#d3ad5a', straw));
  b.rod([0, 2.3, 0], [0, 3, 0], 0.05, '#8a6a3a', 0.04);
  const at = outline[8];
  b.add(lathe([[at[0] + 0.02, at[1] - 0.06], [at[0] + 0.06, at[1]], [at[0] - 0.02, at[1] + 0.06]], 24, '#a27a38'));
}
