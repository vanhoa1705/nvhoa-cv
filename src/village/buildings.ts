/** Building types shared by several places: long halls, pagoda towers and thatched homes. */
import { Matrix4 } from 'three';
import { DARK_WOOD, GOLD, LIME, RED_WOOD, STONE, WOOD } from './builder';
import type { Builder } from './builder';
import { lathe } from './geometry';
import { LANTERN, jar, lantern, lotusBud, strawStack } from './props';

export interface HallSize {
  width: number;
  depth: number;
  height: number;
  bays: number;
  wall?: string;
}

const HALL_BASE = 0.5;

/** Timber hall on a stone platform with an open porch. */
export function hall(b: Builder, { width, depth, height, bays, wall = LIME }: HallSize): void {
  b.stoneBase(width + 1.8, depth + 1.8, HALL_BASE);
  b.steps(2.2, 3, depth / 2 + 0.85, HALL_BASE);
  const bay = width / bays;
  for (let i = 0; i <= bays; i++) {
    const x = -width / 2 + i * bay;
    for (const z of [depth / 2 + 0.3, depth / 2 - 0.9, -depth / 2 + 0.2]) b.post(height, 0.14, RED_WOOD, x, HALL_BASE, z);
    if (i === bays) continue;
    const middle = x + bay / 2;
    b.panelDoor(bay - 0.3, height * 0.86, middle, HALL_BASE, depth / 2 - 0.9);
    b.box(bay, 0.2, 0.16, WOOD[1], middle, HALL_BASE + height - 0.24, depth / 2 + 0.3);
    b.box((bay - 0.3) * 0.5, 0.16, 0.1, GOLD, middle, HALL_BASE + height - 0.42, depth / 2 + 0.3);
  }
  for (const side of [-1, 1]) b.box(0.18, height, depth - 1.1, wall, (side * width) / 2, HALL_BASE, -0.35);
  b.box(width, height, 0.18, wall, 0, HALL_BASE, -depth / 2 + 0.2);
  b.room(width, height, depth - 1.1, 0, HALL_BASE, -0.35);
  b.curvedRoof({
    y: height + 0.55,
    halfWidth: width / 2 + 1.5,
    halfDepth: depth / 2 + 1.5,
    height: height * 0.95,
    topHalfWidth: width * 0.33,
    topHalfDepth: 0.06,
    lift: 0.8
  });
}

export interface TowerStyle {
  floors: number;
  color: string;
  /** Lanterns on every floor mark the current job. */
  lit?: boolean;
}

const TOWER_WIDTH = 4.1;
const floorWidth = (floor: number) => TOWER_WIDTH * (1 - (floor * 0.55) / 6);
const FINIAL = [[0.3, 0], [0.32, 0.12], [0.14, 0.2], [0.26, 0.42], [0.12, 0.6], [0.18, 0.78], [0.07, 0.95], [0.02, 1.7]] as const;

export function tower(ground: Builder, { floors, color, lit = false }: TowerStyle): void {
  ground.stoneBase(7, 7, 0.45);
  const b = ground.at(0, 0.45, 0);
  b.stoneBase(5.8, 5.8, 0.4);
  b.steps(1.6, 3, 2.9, 0.4);
  for (const x of [-3.2, 3.2]) {
    for (const z of [-3.2, 3.2]) {
      b.box(0.35, 0.7, 0.35, STONE, x, 0, z);
      lotusBud(b.at(x, 0.7, z), 0.2);
    }
  }
  let y = 0.4;
  for (let floor = 0; floor < floors; floor++) {
    const width = floorWidth(floor);
    const height = 2 - floor * 0.07;
    const top = floor === floors - 1;
    b.box(width - 0.2, height, width - 0.2, LIME, 0, y, 0);
    b.room(width, height, width, 0, y, 0);
    for (let side = 0; side < 4; side++) {
      const face = b.child(new Matrix4().makeRotationY((side * Math.PI) / 2));
      towerFace(face, { width, height, y, color, balcony: floor > 0, lit: lit || floor === 0 });
    }
    y += height;
    const upper = top ? 0.05 : floorWidth(floor + 1) / 2 + 0.42;
    b.curvedRoof({
      y: y + 0.12,
      halfWidth: width / 2 + 1.25,
      halfDepth: width / 2 + 1.25,
      height: top ? 1.7 : 0.72,
      topHalfWidth: upper,
      topHalfDepth: upper,
      lift: 0.62
    });
    y += top ? 1.75 : 0.78;
  }
  b.finial(y, FINIAL);
  for (const side of [-1, 1]) {
    ground.rod([side * 2.6, 0, 4.2], [side * 2.6, 5.85, 4.2], 0.07, DARK_WOOD);
    ground.rod([side * 2.6, 5.85, 4.2], [side * 2.6, 6.2, 4.2], 0.09, GOLD, 0.01);
    for (let i = 0; i < 6; i++) {
      ground.box(0.62, 0.62, 0.03, i % 2 ? GOLD : color, side * 2.98, 1.95 + i * 0.62, 4.2);
    }
  }
}

interface FaceStyle {
  width: number;
  height: number;
  y: number;
  color: string;
  balcony: boolean;
  /** A lantern hangs from the corner instead of a bell. */
  lit: boolean;
}

function towerFace(b: Builder, { width, height, y, color, balcony, lit }: FaceStyle): void {
  const half = width / 2;
  for (const x of [-half, -half / 3, half / 3]) b.rod([x, y, half], [x, y + height, half], 0.11, color, 0.1, 9);
  b.panelDoor(half * 0.56, height * 0.78, 0, y, half - 0.08);
  for (const side of [-1, 1]) {
    const x = side * half * 0.67;
    b.box(half * 0.46, height * 0.4, 0.05, '#ffcf7a', x, y + height * 0.36, half - 0.09);
    for (let bar = -2; bar <= 2; bar++) {
      b.box(0.03, height * 0.4, 0.05, DARK_WOOD, x + bar * half * 0.1, y + height * 0.36, half - 0.05);
    }
    b.box(half * 0.5, 0.05, 0.08, DARK_WOOD, x, y + height * 0.55, half - 0.05);
  }
  b.box(width + 0.2, 0.16, 0.16, color, 0, y + height - 0.18, half);
  for (let i = 0; i < 7; i++) {
    const x = -half + (i * width) / 6;
    b.box(0.12, 0.12, 0.5, GOLD, x, y + height - 0.02, half + 0.2);
    b.box(0.3, 0.1, 0.14, color, x, y + height + 0.08, half + 0.3);
  }
  if (balcony) {
    const rail = half + 0.42;
    b.box(width + 0.9, 0.07, 0.07, color, 0, y + 0.55, rail);
    b.box(width + 0.9, 0.05, 0.06, color, 0, y + 0.3, rail);
    for (let i = 0; i <= 10; i++) b.box(0.05, 0.6, 0.05, color, -rail + (i * rail) / 5, y, rail);
  }
  if (lit) {
    lantern(b.at(half + 0.55, y + height * 0.68, half + 0.55), LANTERN);
  } else {
    const bell = lathe([[0.02, 0.2], [0.06, 0.16], [0.09, 0]], 8, '#d8a93a');
    b.add(bell.translate(half + 0.95, y + height + 0.02, half + 0.95));
  }
}

/** Mud-walled home with a thatched roof, water jars and a straw stack. */
export function hut(b: Builder, width = 4.4): void {
  b.box(width + 0.8, 0.22, 4, '#9b7650', 0, 0, 0);
  b.box(width, 1.7, 2.8, '#c79f6b', 0, 0.2, -0.2);
  b.room(width, 1.7, 2.8, 0, 0.2, -0.2);
  for (let i = 0; i <= 8; i++) {
    for (const side of [-1, 1]) b.box(0.05, 1.6, 0.05, '#8b6336', -width / 2 + (i * width) / 8, 0.25, -0.2 + side * 1.42);
  }
  for (const x of [-width / 2, -width / 6, width / 6, width / 2]) b.rod([x, 0.2, 1.75], [x, 2, 1.75], 0.07, '#8a9a4a');
  b.panelDoor(1.2, 1.45, 0, 0.22, 1.22);
  for (const side of [-1, 1]) {
    b.box(0.8, 0.6, 0.06, DARK_WOOD, side * width * 0.32, 0.8, 1.22);
    for (let i = 0; i < 6; i++) b.box(0.035, 0.6, 0.05, '#a9b35c', side * width * 0.32 - 0.33 + i * 0.13, 0.8, 1.27);
  }
  b.curvedRoof({
    y: 1.95,
    halfWidth: width / 2 + 0.75,
    halfDepth: 2.35,
    height: 1.75,
    topHalfWidth: width * 0.36,
    topHalfDepth: 0.06,
    lift: 0.02,
    thatch: true
  });
  for (const [x, z] of [[-width / 2 - 0.1, 2.3], [-width / 2 + 0.6, 2.45]]) {
    jar(b.at(x, 0, z));
  }
  strawStack(b.at(width / 2 + 2, 0, -0.6));
}
