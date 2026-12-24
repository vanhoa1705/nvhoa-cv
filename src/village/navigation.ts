import { BOUNDS, ROADS, SPAWN } from './layout';
import type { Obstacle, Vec2 } from './layout';

const CELL = 0.5;
const BODY_RADIUS = 0.35;
const OFF_ROAD_COST = 2.2;
const COLUMNS = Math.round((BOUNDS.maxX - BOUNDS.minX) / CELL);
const ROWS = Math.round((BOUNDS.maxZ - BOUNDS.minZ) / CELL);

const NEIGHBOURS = [
  [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]
] as const;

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

function distanceToSegment(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t);
}

function onRoad(p: Vec2): boolean {
  return ROADS.some((road) =>
    road.points.some((b, i) => i > 0 && distanceToSegment(p, road.points[i - 1], b) < road.width / 2)
  );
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
    const free = new Uint8Array(COLUMNS * ROWS);
    for (let cell = 0; cell < free.length; cell++) {
      const p = this.center(cell);
      free[cell] = obstacles.some((o) => blocks(o, p)) ? 0 : 1;
      this.price[cell] = onRoad(p) ? 1 : OFF_ROAD_COST;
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
      const c = this.center(cell);
      const d = (c.x - p.x) ** 2 + (c.z - p.z) ** 2;
      if (d < bestDistance) {
        bestDistance = d;
        best = cell;
      }
    }
    return this.center(best);
  }

  /** Way points after `from`, ending at `to` or at the closest place the visitor can stand. */
  findPath(from: Vec2, to: Vec2): Vec2[] {
    const start = this.nearestWalkable(from);
    const end = this.nearestWalkable(to);
    const cells = this.search(this.cellAt(start), this.cellAt(end));
    const route = [start, ...cells.slice(1, -1).map((c) => this.center(c)), end];
    return this.straighten(route).slice(1);
  }

  private search(start: number, goal: number): number[] {
    const cost = new Float64Array(this.open.length).fill(Infinity);
    const previous = new Int32Array(this.open.length).fill(-1);
    const closed = new Uint8Array(this.open.length);
    const queue = new Queue();
    const target = this.center(goal);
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
        const c = this.center(next);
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

  private center(cell: number): Vec2 {
    return {
      x: BOUNDS.minX + ((cell % COLUMNS) + 0.5) * CELL,
      z: BOUNDS.minZ + (Math.floor(cell / COLUMNS) + 0.5) * CELL
    };
  }

  private neighbour(cell: number, dx: number, dz: number): number {
    const column = (cell % COLUMNS) + dx;
    const row = Math.floor(cell / COLUMNS) + dz;
    if (column < 0 || column >= COLUMNS || row < 0 || row >= ROWS) return -1;
    return row * COLUMNS + column;
  }
}
