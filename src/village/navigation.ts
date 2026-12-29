import { BOUNDS, ROADS, SPAWN, distanceToSegment } from './layout';
import type { Obstacle, Vec2 } from './layout';

const CELL = 0.5;
const BODY_RADIUS = 0.35;
const OFF_ROAD_COST = 2.2;
const COLUMNS = Math.round((BOUNDS.maxX - BOUNDS.minX) / CELL);
const ROWS = Math.round((BOUNDS.maxZ - BOUNDS.minZ) / CELL);

const NEIGHBOURS = [
  [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]
] as const;

/** Metres from a point to an obstacle; 0 inside. */
export function gapTo(o: Obstacle, p: Vec2): number {
  const dx = p.x - o.x;
  const dz = p.z - o.z;
  if (o.kind === 'circle') return Math.max(0, Math.hypot(dx, dz) - o.radius);
  const cos = Math.cos(o.facing);
  const sin = Math.sin(o.facing);
  return Math.hypot(
    Math.max(0, Math.abs(dx * cos - dz * sin) - o.halfWidth),
    Math.max(0, Math.abs(dx * sin + dz * cos) - o.halfDepth)
  );
}

function blocks(o: Obstacle, p: Vec2): boolean {
  const dx = p.x - o.x;
  const dz = p.z - o.z;
  if (o.kind === 'circle') return Math.hypot(dx, dz) < o.radius + BODY_RADIUS;
  const cos = Math.cos(o.facing);
  const sin = Math.sin(o.facing);
  return (
    Math.abs(dx * cos - dz * sin) < o.halfWidth + BODY_RADIUS && Math.abs(dx * sin + dz * cos) < o.halfDepth + BODY_RADIUS
  );
}

const centerOf = (cell: number): Vec2 => ({
  x: BOUNDS.minX + ((cell % COLUMNS) + 0.5) * CELL,
  z: BOUNDS.minZ + (Math.floor(cell / COLUMNS) + 0.5) * CELL
});

/** Runs `visit` for every cell whose middle lies in the box. */
function eachCell(minX: number, maxX: number, minZ: number, maxZ: number, visit: (cell: number, center: Vec2) => void): void {
  const first = (value: number, origin: number) => Math.max(0, Math.floor((value - origin) / CELL));
  const last = (value: number, origin: number, count: number) => Math.min(count - 1, Math.floor((value - origin) / CELL));
  const lastColumn = last(maxX, BOUNDS.minX, COLUMNS);
  const lastRow = last(maxZ, BOUNDS.minZ, ROWS);
  for (let row = first(minZ, BOUNDS.minZ); row <= lastRow; row++) {
    for (let column = first(minX, BOUNDS.minX); column <= lastColumn; column++) {
      const cell = row * COLUMNS + column;
      visit(cell, centerOf(cell));
    }
  }
}

/** Where a move from `from` to `to` crosses cell borders, as shares of the way (0 to 1). */
function gridCrossings(from: number, to: number, origin: number): number[] {
  const first = Math.ceil((Math.min(from, to) - origin) / CELL);
  const last = Math.floor((Math.max(from, to) - origin) / CELL);
  const crossings: number[] = [];
  if (from === to) return crossings;
  for (let line = first; line <= last; line++) crossings.push((origin + line * CELL - from) / (to - from));
  return crossings;
}

/** Smallest-first queue of cells. */
class Queue {
  private readonly cells: number[] = [];
  private readonly costs: number[] = [];

  get size(): number {
    return this.cells.length;
  }

  push(cell: number, cost: number): void {
    let i = this.cells.length;
    this.cells.push(cell);
    this.costs.push(cost);
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (this.costs[parent] <= this.costs[i]) break;
      this.swap(i, parent);
      i = parent;
    }
  }

  pop(): number {
    const top = this.cells[0];
    const last = this.cells.length - 1;
    this.swap(0, last);
    this.cells.pop();
    this.costs.pop();
    let i = 0;
    for (;;) {
      const left = i * 2 + 1;
      const right = left + 1;
      let least = i;
      if (left < last && this.costs[left] < this.costs[least]) least = left;
      if (right < last && this.costs[right] < this.costs[least]) least = right;
      if (least === i) return top;
      this.swap(i, least);
      i = least;
    }
  }

  private swap(a: number, b: number): void {
    [this.cells[a], this.cells[b]] = [this.cells[b], this.cells[a]];
    [this.costs[a], this.costs[b]] = [this.costs[b], this.costs[a]];
  }
}

/** Walkable cells of the village. Pockets that cannot be reached from the gate count as blocked. */
export class NavGrid {
  private readonly open = new Uint8Array(COLUMNS * ROWS);
  private readonly price = new Float32Array(COLUMNS * ROWS);

  constructor(obstacles: readonly Obstacle[]) {
    const free = new Uint8Array(COLUMNS * ROWS).fill(1);
    for (const o of obstacles) {
      const reach = (o.kind === 'circle' ? o.radius : o.halfWidth + o.halfDepth) + 2 * BODY_RADIUS;
      eachCell(o.x - reach, o.x + reach, o.z - reach, o.z + reach, (cell, center) => {
        if (blocks(o, center)) free[cell] = 0;
      });
    }
    this.price.fill(OFF_ROAD_COST);
    for (const { points, width } of ROADS) {
      const half = width / 2;
      for (let i = 1; i < points.length; i++) {
        const [a, b] = [points[i - 1], points[i]];
        const [minX, maxX] = [Math.min(a.x, b.x) - half, Math.max(a.x, b.x) + half];
        const [minZ, maxZ] = [Math.min(a.z, b.z) - half, Math.max(a.z, b.z) + half];
        eachCell(minX, maxX, minZ, maxZ, (cell, center) => {
          if (distanceToSegment(center, a, b) < half) this.price[cell] = 1;
        });
      }
    }
    const start = this.cellAt(SPAWN);
    const pending = free[start] ? [start] : [];
    this.open[start] = free[start];
    while (pending.length > 0) {
      const cell = pending.pop()!;
      for (const [dx, dz] of NEIGHBOURS.slice(0, 4)) {
        const next = this.neighbour(cell, dx, dz);
        if (next < 0 || !free[next] || this.open[next]) continue;
        this.open[next] = 1;
        pending.push(next);
      }
    }
  }

  isWalkable(p: Vec2): boolean {
    const cell = this.cellAt(p);
    return cell >= 0 && this.open[cell] === 1;
  }

  nearestWalkable(p: Vec2): Vec2 {
    if (this.isWalkable(p)) return { x: p.x, z: p.z };
    let best = this.cellAt(SPAWN);
    let bestDistance = Infinity;
    for (let cell = 0; cell < this.open.length; cell++) {
      if (!this.open[cell]) continue;
      const c = centerOf(cell);
      const d = (c.x - p.x) ** 2 + (c.z - p.z) ** 2;
      if (d < bestDistance) {
        bestDistance = d;
        best = cell;
      }
    }
    return centerOf(best);
  }

  /** Way points after `from`, ending at `to` or at the closest place the visitor can stand. */
  findPath(from: Vec2, to: Vec2): Vec2[] {
    const start = this.nearestWalkable(from);
    const end = this.nearestWalkable(to);
    const cells = this.search(this.cellAt(start), this.cellAt(end));
    const route = [start, ...cells.slice(1, -1).map((c) => centerOf(c)), end];
    return this.straighten(route).slice(1);
  }

  private search(start: number, goal: number): number[] {
    const cost = new Float64Array(this.open.length).fill(Infinity);
    const previous = new Int32Array(this.open.length).fill(-1);
    const closed = new Uint8Array(this.open.length);
    const queue = new Queue();
    const target = centerOf(goal);
    cost[start] = 0;
    queue.push(start, 0);
    while (queue.size > 0) {
      const cell = queue.pop();
      if (cell === goal) break;
      if (closed[cell]) continue;
      closed[cell] = 1;
      for (const [dx, dz] of NEIGHBOURS) {
        const next = this.neighbour(cell, dx, dz);
        if (next < 0 || !this.open[next] || closed[next]) continue;
        const diagonal = dx !== 0 && dz !== 0;
        if (diagonal && !(this.open[this.neighbour(cell, dx, 0)] && this.open[this.neighbour(cell, 0, dz)])) continue;
        const length = CELL * (diagonal ? Math.SQRT2 : 1);
        const total = cost[cell] + (length * (this.price[cell] + this.price[next])) / 2;
        if (total >= cost[next]) continue;
        cost[next] = total;
        previous[next] = cell;
        const c = centerOf(next);
        queue.push(next, total + Math.hypot(c.x - target.x, c.z - target.z));
      }
    }
    const cells: number[] = [];
    for (let cell = goal; cell >= 0; cell = previous[cell]) cells.push(cell);
    return cells.reverse();
  }

  /** Drops way points when the straight line is walkable and no more expensive, so roads are still followed. */
  private straighten(route: readonly Vec2[]): Vec2[] {
    const result = [route[0]];
    let anchor = 0;
    let along = 0;
    for (let i = 1; i < route.length; i++) {
      along += this.lineCost(route[i - 1], route[i]);
      const next = route[i + 1];
      if (next) {
        const viaNext = along + this.lineCost(route[i], next);
        if (this.lineCost(route[anchor], next) <= viaNext * 1.02) continue;
      }
      result.push(route[i]);
      anchor = i;
      along = 0;
    }
    return result;
  }

  /** Exact price of a straight line: visits every cell it crosses, however briefly. */
  private lineCost(a: Vec2, b: Vec2): number {
    const cuts = [0, 1, ...gridCrossings(a.x, b.x, BOUNDS.minX), ...gridCrossings(a.z, b.z, BOUNDS.minZ)];
    cuts.sort((p, q) => p - q);
    let total = 0;
    for (let i = 1; i < cuts.length; i++) {
      const share = cuts[i] - cuts[i - 1];
      if (share < 1e-9) continue;
      const t = (cuts[i] + cuts[i - 1]) / 2;
      const cell = this.cellAt({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
      if (cell < 0 || !this.open[cell]) return Infinity;
      total += share * this.price[cell];
    }
    return total * Math.hypot(b.x - a.x, b.z - a.z);
  }

  private cellAt(p: Vec2): number {
    const column = Math.floor((p.x - BOUNDS.minX) / CELL);
    const row = Math.floor((p.z - BOUNDS.minZ) / CELL);
    if (!(column >= 0 && column < COLUMNS && row >= 0 && row < ROWS)) return -1;
    return row * COLUMNS + column;
  }

  private neighbour(cell: number, dx: number, dz: number): number {
    const column = (cell % COLUMNS) + dx;
    const row = Math.floor(cell / COLUMNS) + dz;
    if (column < 0 || column >= COLUMNS || row < 0 || row >= ROWS) return -1;
    return row * COLUMNS + column;
  }
}
