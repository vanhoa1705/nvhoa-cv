import type { Vec2 } from './layout';
import type { NavGrid } from './navigation';

export interface Walker {
  x: number;
  z: number;
  heading: number;
  path: Vec2[];
  moving: boolean;
}

export const WALK_SPEED = 5.5;
const TURN_SPEED = 12;
/** A longer frame (hidden tab, slow machine) must not carry the walker through a wall. */
const LONGEST_STEP = 0.045;

function turnTowards(walker: Walker, dx: number, dz: number, dt: number): void {
  const wanted = Math.atan2(dx, dz);
  const gap = Math.atan2(Math.sin(wanted - walker.heading), Math.cos(wanted - walker.heading));
  walker.heading += Math.sign(gap) * Math.min(Math.abs(gap), TURN_SPEED * dt);
}

function walkFreely(walker: Walker, input: Vec2, dt: number, grid: NavGrid): void {
  const dx = input.x * WALK_SPEED * dt;
  const dz = input.z * WALK_SPEED * dt;
  const options = [
    { x: walker.x + dx, z: walker.z + dz },
    { x: walker.x + dx, z: walker.z },
    { x: walker.x, z: walker.z + dz }
  ];
  const next = options.find((p) => (p.x !== walker.x || p.z !== walker.z) && grid.isWalkable(p));
  walker.moving = next !== undefined;
  if (next) {
    walker.x = next.x;
    walker.z = next.z;
  }
  turnTowards(walker, input.x, input.z, dt);
}

function walkPath(walker: Walker, dt: number): void {
  let left = WALK_SPEED * dt;
  walker.moving = walker.path.length > 0;
  while (left > 0 && walker.path.length > 0) {
    const target = walker.path[0];
    const dx = target.x - walker.x;
    const dz = target.z - walker.z;
    const length = Math.hypot(dx, dz);
    if (length > 0) turnTowards(walker, dx, dz, dt);
    if (length <= left) {
      walker.x = target.x;
      walker.z = target.z;
      walker.path.shift();
      left -= length;
    } else {
      walker.x += (dx / length) * left;
      walker.z += (dz / length) * left;
      left = 0;
    }
  }
}

/** Moves the walker by one frame. Direct input (already turned to village axes, length up to 1) cancels the route. */
export function stepWalker(walker: Walker, input: Vec2, dt: number, grid: NavGrid): void {
  const step = Math.min(dt, LONGEST_STEP);
  if (input.x !== 0 || input.z !== 0) {
    walker.path = [];
    walkFreely(walker, input, step, grid);
  } else {
    walkPath(walker, step);
  }
}

/** A finger that rests on the stick is never exactly in the middle. */
const STICK_SLACK = 0.18;

/** Walking direction for a stick pulled this far, as shares of its reach: nothing near the middle, full speed at the rim. */
export function stickInput(x: number, z: number): Vec2 {
  const pull = Math.hypot(x, z);
  if (pull <= STICK_SLACK) return { x: 0, z: 0 };
  const speed = Math.min(1, (pull - STICK_SLACK) / (0.85 - STICK_SLACK));
  return { x: (x / pull) * speed, z: (z / pull) * speed };
}

const DIRECTIONS: Record<string, Vec2> = {
  ArrowUp: { x: 0, z: -1 },
  KeyW: { x: 0, z: -1 },
  ArrowDown: { x: 0, z: 1 },
  KeyS: { x: 0, z: 1 },
  ArrowLeft: { x: -1, z: 0 },
  KeyA: { x: -1, z: 0 },
  ArrowRight: { x: 1, z: 0 },
  KeyD: { x: 1, z: 0 }
};

/** Held movement keys, by physical position (`event.code`). */
export class KeyState {
  private readonly held = new Set<string>();

  /** Returns whether the key moves the visitor. */
  press(code: string): boolean {
    if (!Object.hasOwn(DIRECTIONS, code)) return false;
    this.held.add(code);
    return true;
  }

  release(code: string): void {
    this.held.delete(code);
  }

  clear(): void {
    this.held.clear();
  }

  direction(): Vec2 {
    let x = 0;
    let z = 0;
    for (const code of this.held) {
      x += DIRECTIONS[code].x;
      z += DIRECTIONS[code].z;
    }
    x = Math.sign(x);
    z = Math.sign(z);
    const length = Math.hypot(x, z) || 1;
    return { x: x / length, z: z / length };
  }
}
