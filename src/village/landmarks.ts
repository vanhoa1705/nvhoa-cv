/** Every building of the village: the CV landmarks, the homes around them, and the small things in between. */
import { CircleGeometry, Matrix4, Vector3 } from 'three';
import {
  Builder, DARK_WOOD, GOLD, MORTAR, PALE_STONE, RED_WOOD, STONE, STONE_BLOCKS, TILE_COLORS, WOOD, emptyStructure
} from './builder';
import type { Structure } from './builder';
import { hall, hut, tower } from './buildings';
import { ball, lathe, paint } from './geometry';
import { CANAL, FENCES, GATE, HUTS, SITES, WELL, bridgeHeight, siteById } from './layout';
import { pick, randomFrom } from './random';

const SIDES = [-1, 1] as const;
const PAPER = '#f6efdc';
const IRON = '#3f464d';

function communalHouse(b: Builder): void {
  hall(b, { width: 11, depth: 5.4, height: 2.7, bays: 5, wall: '#a5522f' });
  b.ridgeDragons(6.05, 3.6);
  for (const side of SIDES) {
    b.lantern(side * 3.3, 2.6, 3.35);
    const urn = lathe([[0.3, 0], [0.42, 0.1], [0.3, 0.3], [0.5, 0.7], [0.52, 0.85], [0.44, 0.9]], 18, '#6f8f86');
    const sand = paint(new CircleGeometry(0.48, 18), '#b9a27a').rotateX(-Math.PI / 2);
    b.add(urn.translate(side * 2.4, 0, 5.3), sand.translate(side * 2.4, 0.8, 5.3));
    for (const z of [9, 11.5]) {
      b.box(0.5, 1.1, 0.5, STONE, side * 6.6, 0, z);
      b.add(ball(0.26, PALE_STONE).translate(side * 6.6, 1.35, z));
    }
  }
}

/** The teacher's house: low desks with paper, ink and brushes outside, and two steles. */
function school(b: Builder): void {
  hall(b, { width: 8, depth: 4.4, height: 2.2, bays: 3 });
  for (const side of SIDES) {
    for (let row = 0; row < 3; row++) {
      const x = side * 1.7;
      const z = 4.7 + row * 1.25;
      b.box(1.5, 0.07, 0.55, WOOD[1], x, 0.42, z);
      for (const leg of [-0.6, 0.6]) b.box(0.08, 0.42, 0.45, WOOD[2], x + leg, 0, z);
      b.box(0.45, 0.02, 0.32, PAPER, x - 0.2, 0.49, z);
      b.box(0.12, 0.05, 0.08, '#20252b', x + 0.35, 0.49, z);
      b.box(0.03, 0.25, 0.03, '#c94f34', x + 0.5, 0.49, z);
      b.box(0.9, 0.05, 0.5, '#c8a65a', x, 0.01, z + 0.55);
    }
    const x = side * 4.6;
    b.box(1.3, 0.35, 0.9, '#8f8678', x, 0, 4.6);
    b.box(0.95, 1.7, 0.24, '#b5ac9f', x, 0.35, 4.6);
    for (let line = 0; line < 6; line++) b.box(0.05, 1.1, 0.02, '#6b6459', x - 0.32 + line * 0.13, 0.6, 4.73);
    b.add(ball(0.48, '#b5ac9f').scale(1, 0.5, 0.3).translate(x, 2.05, 4.6));
  }
}

/** Smithy and carpentry: a glowing forge, an anvil, stacked logs and planks. */
function workshop(b: Builder): void {
  hall(b, { width: 7.4, depth: 4.4, height: 2.2, bays: 3, wall: '#9b6b42' });
  b.box(1.7, 0.9, 1.4, '#8f8678', 3.4, 0, 4.6);
  b.box(1.9, 0.12, 1.6, '#6b6459', 3.4, 0.9, 4.6);
  b.box(1.1, 0.1, 0.8, '#ff7a22', 3.4, 0.98, 4.6);
  for (let i = 0; i < 9; i++) {
    const coal = ball(0.13, i % 2 ? '#ffb040' : '#3a2a22');
    b.add(coal.translate(3 + (i % 3) * 0.35, 1.1, 4.35 + Math.floor(i / 3) * 0.25));
  }
  b.rod([1.6, 0, 4.7], [1.6, 0.5, 4.7], 0.3, WOOD[2], 0.26, 9);
  b.box(0.8, 0.22, 0.3, IRON, 1.6, 0.5, 4.7);
  b.box(0.3, 0.16, 0.16, IRON, 1.6, 0.78, 4.45);
  b.box(0.09, 0.09, 0.8, WOOD[3], 1.6, 0.75, 4.8, { rx: 0.2 });
  for (let layer = 0; layer < 3; layer++) {
    for (let i = 0; i < 4 - layer; i++) {
      const y = 0.22 + layer * 0.36;
      const z = 4.2 + (i + layer / 2) * 0.42;
      b.rod([-5, y, z], [-2, y, z], 0.2, WOOD[(i + layer) % 4], 0.19, 10);
      b.add(paint(new CircleGeometry(0.19, 12), '#d9ad74').rotateY(Math.PI / 2).translate(-1.99, y, z));
    }
  }
  for (let i = 0; i < 6; i++) b.box(0.22, 2.4, 0.06, WOOD[i % 4], 5 + i * 0.05, 0, 1.4 - i * 0.28, { rz: 0.12 });
}

/** Open pavilion with the messenger's drum, a writing desk and a letter box. */
function messengerPost(b: Builder): void {
  b.stoneBase(4.6, 4.6, 0.4);
  b.steps(1.6, 2, 2.3, 0.4);
  b.box(3.2, 0.8, 0.08, WOOD[1], 0, 0.4, -1.6);
  for (const x of [-1.6, 1.6]) {
    for (const z of [-1.6, 1.6]) b.post(2.7, 0.14, RED_WOOD, x, 0.4, z);
    for (let i = 0; i < 9; i++) b.box(0.05, 0.6, 0.05, WOOD[3], x, 0.4, -1.4 + i * 0.35);
  }
  b.curvedRoof({
    y: 3.2, halfWidth: 2.9, halfDepth: 2.9, height: 1.9, topHalfWidth: 0.05, topHalfDepth: 0.05, lift: 0.65
  });
  b.finial(5.1, [[0.2, 0], [0.24, 0.15], [0.1, 0.3], [0.03, 0.8]]);
  const drum = lathe([[0, -0.6], [0.42, -0.6], [0.55, 0], [0.42, 0.6], [0, 0.6]], 20, '#b5382a');
  b.add(drum.rotateZ(Math.PI / 2).translate(0, 1.7, -0.4));
  for (const side of SIDES) {
    const skin = paint(new CircleGeometry(0.42, 20), '#f1dfb8');
    b.add(skin.rotateY((side * Math.PI) / 2).translate(side * 0.61, 1.7, -0.4));
  }
  b.box(1.6, 0.8, 0.6, WOOD[0], 0, 0.4, 0.6);
  for (let i = 0; i < 4; i++) b.box(0.4, 0.05, 0.28, PAPER, -0.5 + i * 0.3, 1.2 + i * 0.03, 0.6, { ry: i });
  b.box(0.6, 0.9, 0.5, '#b5382a', 2.9, 0, 2.2);
  b.box(0.72, 0.14, 0.62, GOLD, 2.9, 0.9, 2.2);
  b.box(0.3, 0.05, 0.02, DARK_WOOD, 2.9, 0.66, 2.46);
}

/** One building per CV section or company; the keys are the ids in `SITES`. */
const LANDMARKS: Record<string, (b: Builder) => void> = {
  summary: communalHouse,
  education: school,
  skills: workshop,
  contact: messengerPost,
  unibiz: (b) => tower(b, { floors: 4, color: '#3f6f70' }),
  goldeneye: (b) => tower(b, { floors: 4, color: '#a8781f' }),
  flynk: (b) => tower(b, { floors: 5, color: '#97301f' }),
  relia: (b) => tower(b, { floors: 5, color: '#a02c2c', lit: true })
};

function gate(b: Builder): void {
  const plaster = '#d9cba9';
  const bricks = ['#a9683f', '#b4754a', '#9b5c37'];
  for (const side of SIDES) {
    const x = side * 2.9;
    b.box(1.7, 4.2, 1.7, plaster, x, 0, 0);
    b.box(2, 0.5, 2, STONE, x, 0, 0);
    b.box(1.95, 0.2, 1.95, MORTAR, x, 3.9, 0);
    b.box(0.5, 2.6, 0.06, '#a5372a', x, 0.9, 0.87);
    for (let i = 0; i < 5; i++) b.box(0.24, 0.24, 0.03, '#e8c25a', x, 1.1 + i * 0.46, 0.91);
    b.lantern(side * 1.7, 3.2, 0.9);
    for (let i = 0; i < 12; i++) {
      b.box(0.95, 1.35 + (i % 2) * 0.1, 0.4, bricks[i % 3], side * (4.3 + i), 0, 0);
      b.box(1, 0.12, 0.6, TILE_COLORS[i % 4], side * (4.3 + i), 1.4, 0);
    }
  }
  b.box(7.6, 1.1, 1.5, plaster, 0, 3.9, 0);
  b.box(3.2, 0.7, 0.08, '#a5372a', 0, 4.1, 0.78);
  for (let i = 0; i < 4; i++) b.box(0.36, 0.42, 0.04, '#e8c25a', -1.05 + i * 0.7, 4.24, 0.83);
  b.curvedRoof({
    y: 5.05, halfWidth: 4.9, halfDepth: 1.7, height: 1.3, topHalfWidth: 2.7, topHalfDepth: 0.05, lift: 0.6
  });
  b.ridgeDragons(6.4, 2.5);
}

function bridge(b: Builder): void {
  for (let i = -7; i <= 7; i++) {
    const z = i * 0.5;
    const y = bridgeHeight({ x: 0, z: CANAL.z + z }) - 0.24;
    b.box(CANAL.bridgeHalfWidth * 2 + 0.1, 0.24, 0.5, STONE_BLOCKS[i % 2 ? 0 : 1], 0, y, z);
    if (i % 2 === 0) continue;
    for (const side of SIDES) {
      const x = side * CANAL.bridgeHalfWidth;
      b.box(0.2, 0.75, 0.2, STONE_BLOCKS[2], x, y + 0.2, z);
      b.box(0.14, 0.12, 1.02, STONE_BLOCKS[2], x, y + 0.78, z, { rx: i * 0.028 });
    }
  }
}

function well(b: Builder): void {
  const ring = lathe(
    [[0.6, 0], [0.56, 0.1], [0.55, 0.42], [0.58, 0.47], [0.57, 0.54], [0.52, 0.56], [0.47, 0.53], [0.46, 0.3]],
    28,
    '#aaa195'
  );
  b.add(ring, paint(new CircleGeometry(0.47, 28), '#4fa9bd').rotateX(-Math.PI / 2).translate(0, 0.36, 0));
  for (const side of SIDES) {
    b.box(0.09, 1.55, 0.09, WOOD[0], side * 0.53, 0.1, 0);
    for (let i = 0; i < 6; i++) {
      const color = pick(b.rand, TILE_COLORS);
      b.box(0.23, 0.05, 0.56, color, -0.6 + i * 0.24, 1.72, side * 0.24, { rx: side * 0.6 });
    }
  }
  b.box(1.5, 0.08, 0.1, MORTAR, 0, 1.86, 0);
  b.rod([-0.53, 1.12, 0], [0.53, 1.12, 0], 0.035, WOOD[2]);
  b.rod([0.05, 1.12, 0], [0.05, 0.84, 0], 0.012, '#d8c398', 0.012, 5);
  b.add(lathe([[0, 0.66], [0.07, 0.66], [0.1, 0.84], [0.08, 0.84], [0, 0.8]], 14, WOOD[3]).translate(0.05, 0, 0));
}

function fences(b: Builder): void {
  const bamboo = ['#b79a58', '#a78a4a', '#c5aa68'];
  for (const { fromX, toX, z } of FENCES) {
    const count = Math.round((toX - fromX) / 0.32);
    for (let i = 0; i <= count; i++) {
      const x = fromX + ((toX - fromX) * i) / count;
      b.rod([x, 0, z], [x + b.rand(-0.04, 0.04), b.rand(0.85, 1.1), z], 0.04, bamboo[i % 3], 0.035, 6);
    }
    for (const y of [0.35, 0.75]) b.rod([fromX, y, z + 0.05], [toX, y, z + 0.05], 0.035, '#9b7f45', 0.035, 6);
  }
}

function placed(x: number, z: number, facing: number, scale = 1): Matrix4 {
  return new Matrix4().makeRotationY(facing).scale(new Vector3(scale, scale, scale)).setPosition(x, 0, z);
}

const HEN_YARDS = [[-20, -9.5], [20, -2.8], [-13, 28.5], [20, 26], [-28, 17.5]] as const;

function hen(b: Builder, white: boolean): void {
  const feathers = white ? '#f4ead6' : '#a5522c';
  const beak = '#e8a52c';
  b.add(
    ball(0.17, feathers).scale(0.8, 0.8, 1.2).translate(0, 0.27, 0),
    ball(0.09, feathers).translate(0, 0.47, 0.17),
    ball(0.05, '#d8332a').translate(0, 0.56, 0.17)
  );
  b.box(0.04, 0.04, 0.08, beak, 0, 0.45, 0.26);
  b.box(0.04, 0.2, 0.14, white ? feathers : '#2f3a34', 0, 0.3, -0.22, { rx: -0.6 });
  for (const side of SIDES) b.box(0.02, 0.16, 0.02, beak, side * 0.05, 0, 0);
}

function buffalo(b: Builder): void {
  const hide = '#5b5450';
  b.add(
    ball(0.62, hide).scale(0.85, 0.85, 1.5).translate(0, 1, 0),
    ball(0.33, hide).scale(0.85, 0.9, 1.3).translate(0, 1.25, 1.15)
  );
  for (const side of SIDES) {
    b.tube([[side * 0.18, 1.5, 1.05], [side * 0.55, 1.6, 0.95], [side * 0.72, 1.85, 0.7]], 0.075, '#2e2a28', 0.02);
    for (const z of [-0.6, 0.6]) b.box(0.22, 0.75, 0.24, hide, side * 0.3, 0, z);
  }
}

function animals(b: Builder): void {
  for (let i = 0; i < 18; i++) {
    const [x, z] = HEN_YARDS[i % HEN_YARDS.length];
    const spot = placed(x + b.rand(-1.6, 1.6), z + b.rand(-1, 1), b.rand(0, Math.PI * 2), b.rand(0.9, 1.2));
    hen(b.child(spot), i % 3 === 0);
  }
  buffalo(b.child(placed(12, 47.5, 0.6, 1.1)));
  buffalo(b.child(placed(-31, 47, 2, 1.1)));
}

function buildLandmark(id: string, out: Structure, matrix: Matrix4): void {
  const build = LANDMARKS[id];
  if (!build) throw new Error(`No building for landmark "${id}"`);
  build(new Builder(out, matrix, randomFrom(SITES.indexOf(siteById(id)) + 1)));
}

/** One landmark on its own, standing at the origin and facing +Z. */
export function buildSite(id: string): Structure {
  const out = emptyStructure();
  buildLandmark(id, out, new Matrix4());
  return out;
}

/** The whole village, everything in its place, as pieces of work that add to `out`; run them in order. */
export function structureSteps(out: Structure): (() => void)[] {
  const rand = randomFrom(20);
  const at = (matrix: Matrix4) => new Builder(out, matrix, rand);
  return [
    ...SITES.map(({ id, x, z, facing }) => () => buildLandmark(id, out, placed(x, z, facing))),
    ...HUTS.map(({ x, z, facing }) => () => hut(at(placed(x, z, facing)))),
    () => gate(at(placed(GATE.x, GATE.z, 0))),
    () => bridge(at(placed(0, CANAL.z, 0))),
    () => well(at(placed(WELL.x, WELL.z, 0))),
    () => fences(at(new Matrix4())),
    () => animals(at(new Matrix4()))
  ];
}
