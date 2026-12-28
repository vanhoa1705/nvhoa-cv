/** The visitor's walk through the village: routes, held keys, and which landmark they stand at. */
import { SITES, SPAWN, doorOf, gapToSite, siteById } from './layout';
import type { Site, Vec2 } from './layout';
import { stepWalker } from './movement';
import type { Walker } from './movement';
import type { NavGrid } from './navigation';

export interface DoorEvents {
  onArrive(id: string): void;
  onLeave(id: string): void;
}

const AT_DOOR = 0.8;
/** As close to a wall as the visitor can get, plus the width of a path-finding cell. */
const AT_WALL = 0.9;
/** Further away than arriving, so that shuffling on the doorstep or along a wall does not count as leaving. */
const LEFT = 1.6;
const NORTH = Math.PI;

const distance = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
const atDoor = (p: Vec2, site: Site) => distance(p, doorOf(site)) < AT_DOOR;
const hasLeft = (p: Vec2, site: Site) => distance(p, doorOf(site)) > LEFT && gapToSite(site, p) > LEFT;

export class Visitor {
  readonly walker: Walker = { ...SPAWN, heading: NORTH, path: [], moving: false };
  private door: string | null = null;
  private goal: string | null = null;

  constructor(
    private readonly grid: NavGrid,
    private readonly events: DoorEvents
  ) {}

  /** Walks to a landmark; asking for the one the visitor already stands at counts as arriving again. */
  walkTo(id: string): void {
    this.leaveDoor();
    this.goal = id;
    this.walker.path = this.grid.findPath(this.walker, doorOf(siteById(id)));
  }

  walkToSpot(spot: Vec2): void {
    this.goal = null;
    this.walker.path = this.grid.findPath(this.walker, spot);
  }

  /** Puts the visitor in front of a landmark at once, without an arrival. */
  standAt(id: string): void {
    const site = siteById(id);
    const spot = this.grid.nearestWalkable(doorOf(site));
    Object.assign(this.walker, spot, { path: [], moving: false });
    this.walker.heading = Math.atan2(site.x - spot.x, site.z - spot.z);
    this.goal = null;
    this.door = id;
  }

  step(input: Vec2, dt: number): void {
    if (input.x !== 0 || input.z !== 0) this.goal = null;
    stepWalker(this.walker, input, dt, this.grid);
    if (this.door !== null && hasLeft(this.walker, siteById(this.door))) this.leaveDoor();
    if (this.door === null) this.checkArrival();
  }

  private checkArrival(): void {
    // On a route, only the door it leads to counts; otherwise touching any wall is enough.
    const onRoute = this.walker.path.length > 0;
    const site = SITES.find((s) =>
      onRoute
        ? this.goal === s.id && atDoor(this.walker, s)
        : atDoor(this.walker, s) || gapToSite(s, this.walker) < AT_WALL
    );
    if (!site) return;
    this.door = site.id;
    this.goal = null;
    this.walker.path = [];
    this.events.onArrive(site.id);
  }

  private leaveDoor(): void {
    if (this.door === null) return;
    const id = this.door;
    this.door = null;
    this.events.onLeave(id);
  }
}
