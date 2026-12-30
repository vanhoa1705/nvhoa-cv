/** Where the animals wander: each one grazes, picks a free spot in its own piece of land, turns and walks there. */
import type { Obstacle, Vec2 } from './layout';
import { gapTo } from './navigation';
import type { Random } from './random';

export type Kind = 'buffalo' | 'hen' | 'dog' | 'cat';

/** Piece of land an animal stays in, given by its middle and half its size. */
export interface Home extends Vec2 {
  halfWidth: number;
  halfDepth: number;
}

interface Nature {
  /** Metres and radians per second. */
  walk: number;
  flee: number;
  turn: number;
  /** Room it needs to turn around on the spot. */
  radius: number;
  /** Goes away when the visitor comes this close. */
  shy: number;
  /** Seconds it stands before it walks on. */
  rest: readonly [min: number, max: number];
  farthest: number;
}

export const NATURE: Record<Kind, Nature> = {
  buffalo: { walk: 0.55, flee: 0.95, turn: 0.55, radius: 1.35, shy: 2.6, rest: [5, 16], farthest: 7 },
  dog: { walk: 0.85, flee: 1.6, turn: 3, radius: 0.5, shy: 1.1, rest: [4, 12], farthest: 7 },
  cat: { walk: 0.55, flee: 2.4, turn: 3.5, radius: 0.36, shy: 1.6, rest: [5, 16], farthest: 5 },
  hen: { walk: 0.42, flee: 1.9, turn: 4, radius: 0.32, shy: 1.7, rest: [2, 8], farthest: 3.5 }
};

export interface Beast extends Vec2 {
  readonly kind: Kind;
  readonly home: Home;
  /** Everything it could bump into at home. */
  readonly near: readonly Obstacle[];
  heading: number;
  /** Where it is going, or null while it stands. */
  goal: Vec2 | null;
  fleeing: boolean;
  /** Seconds left to stand. */
  rest: number;
  /** Head on the ground; dogs and cats sit instead. */
  eating: boolean;
  /** Metres walked in this step, turning included; the legs follow it. */
  stride: number;
}

const ARRIVED = 0.12;
/** Straight ahead enough to start walking. */
const AHEAD = 0.45;

const angleTo = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

export class Herd {
  readonly beasts: Beast[] = [];

  constructor(
    private readonly obstacles: readonly Obstacle[],
    private readonly rand: Random
  ) {}

  /** Puts an animal on a free spot of its home. */
  add(kind: Kind, home: Home): Beast {
    const { rand } = this;
    const { radius, rest } = NATURE[kind];
    const reach = Math.hypot(home.halfWidth, home.halfDepth) + radius;
    const beast: Beast = {
      kind, home, near: this.obstacles.filter((o) => gapTo(o, home) < reach), x: home.x, z: home.z, heading: rand(0, Math.PI * 2), goal: null, fleeing: false,
      rest: rand(0, rest[1]), eating: rand(0, 1) < 0.6, stride: 0
    };
    for (let i = 0; i < 60; i++) {
      const spot = this.anySpot(home);
      if (!this.isFree(beast, spot)) continue;
      Object.assign(beast, spot);
      break;
    }
    this.beasts.push(beast);
    return beast;
  }

  step(dt: number, visitor: Vec2): void {
    for (const beast of this.beasts) this.move(beast, dt, visitor);
  }

  /** Whether the animal can stand there without touching a wall, a tree or another animal, or leaving its home. */
  isFree(beast: Beast, p: Vec2): boolean {
    const { home, kind } = beast;
    const { radius } = NATURE[kind];
    if (Math.abs(p.x - home.x) > home.halfWidth || Math.abs(p.z - home.z) > home.halfDepth) return false;
    if (beast.near.some((o) => gapTo(o, p) < radius)) return false;
    return this.beasts.every((other) => {
      if (other === beast) return true;
      const gap = Math.hypot(other.x - p.x, other.z - p.z);
      // Two that already stand too close may still move apart.
      return gap > radius + NATURE[other.kind].radius || gap > Math.hypot(other.x - beast.x, other.z - beast.z);
    });
  }

  private move(beast: Beast, dt: number, visitor: Vec2): void {
    const nature = NATURE[beast.kind];
    beast.stride = 0;
    if (!beast.fleeing && Math.hypot(visitor.x - beast.x, visitor.z - beast.z) < nature.shy) {
      const goal = this.wayOut(beast, visitor);
      if (goal) Object.assign(beast, { goal, fleeing: true });
    }
    if (!beast.goal) {
      beast.rest -= dt;
      if (beast.rest > 0) return;
      beast.goal = this.nextGoal(beast);
      if (!beast.goal) this.stand(beast);
      return;
    }
    const dx = beast.goal.x - beast.x;
    const dz = beast.goal.z - beast.z;
    const left = Math.hypot(dx, dz);
    if (left < ARRIVED) {
      this.stand(beast);
      return;
    }
    const gap = angleTo(beast.heading, Math.atan2(dx, dz));
    const turn = Math.sign(gap) * Math.min(Math.abs(gap), nature.turn * (beast.fleeing ? 2 : 1) * dt);
    beast.heading += turn;
    // The feet keep stepping while it turns on the spot.
    beast.stride = Math.abs(turn) * nature.radius * 0.4;
    if (Math.abs(gap) > AHEAD) return;
    const way = Math.min(left, (beast.fleeing ? nature.flee : nature.walk) * dt);
    const next = { x: beast.x + (dx / left) * way, z: beast.z + (dz / left) * way };
    if (!this.isFree(beast, next)) {
      this.stand(beast);
      return;
    }
    Object.assign(beast, next);
    beast.stride += way;
  }

  private stand(beast: Beast): void {
    const [min, max] = NATURE[beast.kind].rest;
    // After an escape it looks around for a moment.
    beast.eating = !beast.fleeing && this.rand(0, 1) < 0.75;
    beast.rest = beast.fleeing ? min / 2 : this.rand(min, max);
    beast.goal = null;
    beast.fleeing = false;
  }

  private nextGoal(beast: Beast): Vec2 | null {
    for (let i = 0; i < 12; i++) {
      const goal = this.anySpot(beast.home);
      const way = Math.hypot(goal.x - beast.x, goal.z - beast.z);
      if (way > 0.6 && way < NATURE[beast.kind].farthest && this.isClear(beast, goal)) return goal;
    }
    return null;
  }

  /** Away from the visitor, or as nearly so as walls allow. */
  private wayOut(beast: Beast, visitor: Vec2): Vec2 | null {
    const away = Math.atan2(beast.x - visitor.x, beast.z - visitor.z);
    for (const length of [2.4, 1.2]) {
      for (const aside of [0, 0.5, -0.5, 1, -1, 1.5, -1.5]) {
        const goal = { x: beast.x + Math.sin(away + aside) * length, z: beast.z + Math.cos(away + aside) * length };
        if (this.isClear(beast, goal)) return goal;
      }
    }
    return null;
  }

  private isClear(beast: Beast, goal: Vec2): boolean {
    const steps = Math.ceil(Math.hypot(goal.x - beast.x, goal.z - beast.z) / 0.3);
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      if (!this.isFree(beast, { x: beast.x + (goal.x - beast.x) * t, z: beast.z + (goal.z - beast.z) * t })) return false;
    }
    return true;
  }

  private anySpot(home: Home): Vec2 {
    return {
      x: home.x + this.rand(-home.halfWidth, home.halfWidth),
      z: home.z + this.rand(-home.halfDepth, home.halfDepth)
    };
  }
}
