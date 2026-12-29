/**
 * Carpentry kit. A `Builder` places parts in a building's own axes (front towards +Z) and collects them in village
 * space: solid parts to be merged into few draws, and roof tiles as instances.
 */
import { BufferGeometry, Float32BufferAttribute, Matrix4, PlaneGeometry, Vector3 } from 'three';
import { ball, block, lathe, limb, mergeSolid, paint } from './geometry';
import type { BlockStyle, Point } from './geometry';
import { pick, randomFrom } from './random';
import type { Random } from './random';

export interface TileInstance {
  matrix: Matrix4;
  color: string;
}

export interface Structure {
  solids: BufferGeometry[];
  tiles: TileInstance[];
  thatch: TileInstance[];
}

export const emptyStructure = (): Structure => ({ solids: [], tiles: [], thatch: [] });

export const WOOD = ['#8a4f2c', '#965a34', '#7c4526', '#a0653c'] as const;
export const DARK_WOOD = '#4a2a1a';
export const RED_WOOD = '#8d3a22';
export const LIME = '#eadfc6';
export const STONE = '#a89f92';
export const PALE_STONE = '#c9bfae';
export const GOLD = '#e0b040';
export const MORTAR = '#d8cbb0';
export const TILE_COLORS = ['#b34a2c', '#a23f26', '#c25a37', '#953620', '#8c4a34'] as const;
const THATCH_COLORS = ['#b8924e', '#a98242', '#c7a45e', '#997339'] as const;
const THATCH_RIDGE = '#8f6d38';
export const STONE_BLOCKS = ['#aaa194', '#9d9487', '#b5ac9f'] as const;
const JADE = '#5f8f86';

export interface RoofShape {
  /** Height of the eaves. */
  y: number;
  /** Half extents at the eaves. */
  halfWidth: number;
  halfDepth: number;
  height: number;
  /** Half extents of the flat line or square at the top. */
  topHalfWidth: number;
  topHalfDepth: number;
  /** How far the corners sweep upwards. */
  lift: number;
  thatch?: boolean;
}

export class Builder {
  constructor(
    private readonly out: Structure,
    private readonly matrix: Matrix4,
    readonly rand: Random
  ) {}

  /** A builder whose axes are moved relative to this one. */
  child(matrix: Matrix4): Builder {
    return new Builder(this.out, this.matrix.clone().multiply(matrix), this.rand);
  }

  raised(y: number): Builder {
    return this.child(new Matrix4().makeTranslation(0, y, 0));
  }

  add(...parts: BufferGeometry[]): void {
    for (const part of parts) {
      const g = part.index ? part.toNonIndexed() : part;
      g.deleteAttribute('uv');
      this.out.solids.push(g.applyMatrix4(this.matrix));
    }
  }

  /** A box standing on height `y`. */
  box(w: number, h: number, d: number, color: string, x: number, y: number, z: number, style?: BlockStyle): void {
    this.add(block(w, h, d, color, [x, y + h / 2, z], style));
  }

  rod(from: Point, to: Point, radius: number, color: string, endRadius = radius, sides = 7): void {
    this.add(limb(from, to, radius, endRadius, { sides, segments: 1 }, color));
  }

  /** Round pillar on a stone foot. */
  post(height: number, radius: number, color: string, x: number, y: number, z: number): void {
    this.rod([x, y, z], [x, y + height, z], radius, color, radius * 0.94, 10);
    this.box(radius * 3, 0.14, radius * 3, STONE, x, y, z);
  }

  tube(points: readonly Point[], radius: number, color: string, endRadius = radius): void {
    const last = points.length - 1;
    const at = (i: number) => radius + ((endRadius - radius) * i) / last;
    for (let i = 0; i < last; i++) this.rod(points[i], points[i + 1], at(i), color, at(i + 1));
  }

  steps(width: number, count: number, z: number, height: number): void {
    for (let i = 0; i < count; i++) {
      this.box(width, (height * (count - i)) / count, 0.34, i % 2 ? '#b3aa9c' : STONE, 0, 0, z + 0.17 + i * 0.32);
    }
  }

  /** Platform faced with two courses of cut stone. */
  stoneBase(width: number, depth: number, height: number): void {
    const across = Math.round(width / 0.8);
    const along = Math.round(depth / 0.8);
    this.box(width - 0.1, height - 0.03, depth - 0.1, '#8d8578', 0, 0, 0);
    for (const side of [-1, 1]) {
      for (let course = 0; course < 2; course++) {
        const y = (course * height) / 2;
        const color = (i: number) => STONE_BLOCKS[(i * 5 + course) % 3];
        for (let i = 0; i < across; i++) {
          const x = -width / 2 + ((i + 0.5) * width) / across;
          this.box(width / across - 0.03, height / 2 - 0.02, 0.14, color(i), x, y, side * (depth / 2 - 0.03));
        }
        for (let i = 0; i < along; i++) {
          const z = -depth / 2 + ((i + 0.5) * depth) / along;
          this.box(0.14, height / 2 - 0.02, depth / along - 0.03, color(i), side * (width / 2 - 0.03), y, z);
        }
      }
    }
  }

  /** Folding wooden doors: carved lower panel, slatted upper half. */
  panelDoor(width: number, height: number, x: number, y: number, z: number): void {
    const leaves = Math.max(2, Math.round(width / 0.5));
    const leaf = width / leaves - 0.06;
    this.box(width, height, 0.06, DARK_WOOD, x, y, z);
    for (let i = 0; i < leaves; i++) {
      const cx = x - width / 2 + ((i + 0.5) * width) / leaves;
      this.box(leaf, height * 0.42, 0.07, WOOD[i % 4], cx, y + height * 0.04, z + 0.04);
      this.box(leaf * 0.7, height * 0.28, 0.05, WOOD[(i + 1) % 4], cx, y + height * 0.11, z + 0.08);
      for (let slat = 0; slat < 5; slat++) {
        const sx = cx - leaf / 2 + 0.03 + (slat * (leaf - 0.06)) / 4;
        this.box(0.025, height * 0.44, 0.04, WOOD[3], sx, y + height * 0.5, z + 0.05);
      }
      for (const rail of [0.47, 0.93]) this.box(leaf, 0.05, 0.07, WOOD[2], cx, y + height * rail, z + 0.05);
    }
  }

  lantern(x: number, y: number, z: number, color = '#e0412a'): void {
    this.add(ball(0.2, color).scale(1, 0.85, 1).translate(x, y, z));
    this.box(0.16, 0.05, 0.16, GOLD, x, y + 0.15, z);
    this.box(0.16, 0.05, 0.16, GOLD, x, y - 0.2, z);
    this.box(0.03, 0.22, 0.03, GOLD, x, y - 0.4, z);
    this.box(0.015, 0.35, 0.015, DARK_WOOD, x, y + 0.18, z);
  }

  /** Two dragons facing the moon on the ridge. */
  ridgeDragons(y: number, half: number): void {
    const joints = 14;
    for (const side of [-1, 1]) {
      const body: Point[] = Array.from({ length: joints + 1 }, (_, i) => {
        const t = i / joints;
        return [side * (half - t * (half - 0.65)), y + 0.12 + 0.2 * Math.sin(t * 11) + t * 0.25, 0];
      });
      this.tube(body, 0.05, JADE, 0.11);
      const head = body[joints];
      this.add(ball(0.17, JADE).translate(head[0], head[1] + 0.04, 0));
      for (let i = 1; i < joints; i += 2) {
        this.box(0.05, 0.16, 0.03, GOLD, body[i][0], body[i][1] + 0.05, 0, { rz: -side * 0.4 });
      }
    }
    this.add(ball(0.24, '#e8b23c').translate(0, y + 0.5, 0));
  }

  finial(y: number, points: readonly (readonly [number, number])[]): void {
    this.add(lathe(points, 14, GOLD).translate(0, y, 0));
  }

  /** Four-sided roof with swept corners, laid tile by tile. */
  curvedRoof(shape: RoofShape): void {
    for (let side = 0; side < 4; side++) this.roofSide(shape, side);
    if (shape.topHalfWidth > 0.3) {
      const top = shape.y + shape.height - 0.02;
      const color = shape.thatch ? THATCH_RIDGE : MORTAR;
      this.box(shape.topHalfWidth * 2 + 0.3, shape.thatch ? 0.2 : 0.3, 0.26, color, 0, top, 0);
    }
  }

  private roofSide(shape: RoofShape, side: number): void {
    const turned = side % 2 === 1;
    const mix = (from: number, to: number, t: number) => from + (to - from) * t;
    const widthAt = (t: number) => mix(shape.topHalfWidth, shape.halfWidth, t);
    const depthAt = (t: number) => mix(shape.topHalfDepth, shape.halfDepth, t);
    const across = turned ? depthAt : widthAt;
    const outward = turned ? widthAt : depthAt;
    /** Surface point: `x` along the eaves, `t` from the ridge (0) to the eaves (1). */
    const surface = (x: number, t: number) => {
      const u = Math.min(1, Math.abs(x) / Math.max(across(t), 0.01));
      return new Vector3(
        x,
        shape.y + shape.height * Math.pow(1 - t, 1.55) + shape.lift * Math.pow(u, 5) * t * t,
        outward(t) + 0.35 * shape.lift * Math.pow(u, 6) * t
      );
    };
    const face = this.child(new Matrix4().makeRotationY((side * Math.PI) / 2));
    face.add(underlay(surface, across, shape.thatch ? '#7d5f34' : '#5e2c1c'));
    face.layTiles(shape, surface, across, Math.hypot(shape.height, outward(1) - outward(0)));

    const hip = Array.from({ length: 10 }, (_, i) => surface(across(i / 9), i / 9));
    const ridge: Point[] = hip.map((p) => [p.x, p.y + 0.06, p.z]);
    if (shape.thatch) {
      face.tube(ridge, 0.11, THATCH_RIDGE);
    } else {
      const [x, y, z] = ridge[9];
      const reach = Math.hypot(x, z);
      const tip = (out: number, up: number): Point => [x * (1 + out / reach), y + up, z * (1 + out / reach)];
      face.tube([...ridge, tip(0.28, 0.2), tip(0.34, 0.45)], 0.095, MORTAR, 0.045);
    }
    const rafters = Math.floor(across(1) / 0.5);
    for (let i = -rafters; i <= rafters; i++) {
      const p = surface(i * 0.5, 0.97);
      face.add(block(0.08, 0.08, 0.7, WOOD[0], [p.x, p.y - 0.14, p.z - 0.3]));
    }
  }

  private layTiles(
    shape: RoofShape,
    surface: (x: number, t: number) => Vector3,
    across: (t: number) => number,
    slant: number
  ): void {
    const width = shape.thatch ? 0.34 : 0.24;
    const rows = Math.max(3, Math.round(slant / (shape.thatch ? 0.36 : 0.3)));
    const columns = Math.ceil(across(1) / width);
    const colors: readonly string[] = shape.thatch ? THATCH_COLORS : TILE_COLORS;
    const target = shape.thatch ? this.out.thatch : this.out.tiles;
    for (let row = 0; row < rows; row++) {
      const t = row / rows;
      const middle = (row + 0.5) / rows;
      const limit = across((row + 1) / rows) - width * 0.25;
      for (let column = -columns; column <= columns; column++) {
        const x = (column + (shape.thatch && row % 2 ? 0.5 : 0)) * width;
        if (Math.abs(x) > limit) continue;
        const origin = surface(x, t);
        const down = surface(x, (row + 1) / rows).sub(origin);
        const length = down.length();
        down.normalize();
        const right = surface(x + 0.02, middle).sub(surface(x - 0.02, middle)).normalize();
        const up = down.clone().cross(right).normalize();
        right.copy(up).cross(down);
        origin.addScaledVector(up, 0.015);
        const matrix = new Matrix4()
          .makeBasis(
            right.multiplyScalar(width),
            up.multiplyScalar(shape.thatch ? 1.3 : 1),
            down.multiplyScalar(length * 1.12)
          )
          .setPosition(origin)
          .premultiply(this.matrix);
        target.push({ matrix, color: pick(this.rand, colors) });
      }
    }
  }
}

/** Dark boards under the tiles, visible from both sides. */
function underlay(surface: (x: number, t: number) => Vector3, across: (t: number) => number, color: string): BufferGeometry {
  const columns = 16;
  const rows = 8;
  const at = (row: number, column: number) => {
    const t = row / rows;
    const p = surface(across(t) * (-1 + (2 * column) / columns), t);
    return [p.x, p.y - 0.05, p.z];
  };
  const position: number[] = [];
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const a = at(row, column);
      const b = at(row + 1, column);
      const c = at(row, column + 1);
      const d = at(row + 1, column + 1);
      position.push(...a, ...b, ...c, ...c, ...b, ...d, ...a, ...c, ...b, ...c, ...d, ...b);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(position, 3));
  g.computeVertexNormals();
  return paint(g, color);
}

type Straw = { length: number; color: string; at: Point; turn: number };

function straws(): Straw[] {
  const rand = randomFrom(3);
  const tones = ['#ffffff', '#d9d0bd', '#efe6d2'];
  return Array.from({ length: 7 }, (_, i) => ({
    length: rand(0.95, 1.25),
    color: tones[i % 3],
    at: [-0.45 + i * 0.15, rand(0, 0.03), 0.5],
    turn: rand(-0.12, 0.12)
  }));
}

/** Loose straw filling one roof cell of 1 x 1; instances scale and tint it. */
export const thatchBundle = (): BufferGeometry =>
  mergeSolid(straws().map(({ length, color, at, turn }) => block(0.2, 0.07, length, color, at, { ry: turn })));

/** The same straw for the distance: only its upper side. */
export const thatchBundleFar = (): BufferGeometry =>
  mergeSolid(
    straws().map(({ length, color, at: [x, y, z], turn }) =>
      paint(new PlaneGeometry(0.2, length).rotateX(-Math.PI / 2).rotateY(turn).translate(x, y + 0.035, z), color)
    )
  );
