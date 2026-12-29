/** Turns pointer input on the canvas into "clicked this landmark", "clicked this spot" and "hovers this landmark". */
import { BoxGeometry, Mesh, Plane, Raycaster, Vector2, Vector3 } from 'three';
import type { PerspectiveCamera } from 'three';
import { SITES } from './layout';
import type { Site, Vec2 } from './layout';

export interface PickerEvents {
  onSite(id: string): void;
  onGround(p: Vec2): void;
  onHover(id: string | null): void;
}

/** A pointer that travels further than this turns the camera instead of clicking. */
const DRAG_PIXELS = 5;
/** A finger is never as still as a mouse. */
const FINGER_DRAG_PIXELS = 12;

/** Roofs reach this far beyond the walls. */
const EAVES = 1.3;

/** The box around a landmark that reacts to the pointer: walls and roof. */
export const hitSize = (site: Site) => ({
  width: (site.halfWidth + EAVES) * 2,
  height: site.labelHeight,
  depth: (site.halfDepth + EAVES) * 2
});

export class Picker {
  private readonly raycaster = new Raycaster();
  private readonly ground = new Plane(new Vector3(0, 1, 0), 0);
  private readonly boxes: Mesh[];
  private pointer: { x: number; y: number } | null = null;
  private pressed: { x: number; y: number } | null = null;
  private hovered: string | null = null;

  constructor(
    private readonly camera: PerspectiveCamera,
    private readonly canvas: HTMLCanvasElement,
    private readonly events: PickerEvents
  ) {
    // Plain boxes instead of the real shapes: testing a ray against every roof tile would take longer than a frame.
    this.boxes = SITES.map((site) => {
      const { width, height, depth } = hitSize(site);
      const box = new Mesh(new BoxGeometry(width, height, depth));
      box.name = site.id;
      box.position.set(site.x, site.labelHeight / 2, site.z);
      box.rotation.y = site.facing;
      box.updateMatrixWorld();
      return box;
    });
    canvas.addEventListener('pointerdown', this.handleDown);
    canvas.addEventListener('pointermove', this.handleMove);
    canvas.addEventListener('pointerup', this.handleUp);
    canvas.addEventListener('pointerleave', this.handleLeave);
    canvas.addEventListener('pointercancel', this.handleCancel);
  }

  /** Call once per frame: the landmark under a resting pointer changes when the camera moves. */
  updateHover(): void {
    const id = this.pointer && !this.pressed ? this.siteAt(this.pointer) : null;
    if (id === this.hovered) return;
    this.hovered = id;
    this.canvas.style.cursor = id ? 'pointer' : '';
    this.events.onHover(id);
  }

  dispose(): void {
    this.canvas.removeEventListener('pointerdown', this.handleDown);
    this.canvas.removeEventListener('pointermove', this.handleMove);
    this.canvas.removeEventListener('pointerup', this.handleUp);
    this.canvas.removeEventListener('pointerleave', this.handleLeave);
    this.canvas.removeEventListener('pointercancel', this.handleCancel);
    for (const box of this.boxes) box.geometry.dispose();
  }

  private aim({ x, y }: { x: number; y: number }): void {
    const { clientWidth, clientHeight } = this.canvas;
    this.raycaster.setFromCamera(new Vector2((x / clientWidth) * 2 - 1, 1 - (y / clientHeight) * 2), this.camera);
  }

  private siteAt(p: { x: number; y: number }): string | null {
    this.aim(p);
    return this.raycaster.intersectObjects(this.boxes, false)[0]?.object.name ?? null;
  }

  private readonly handleDown = (event: PointerEvent): void => {
    // A second finger makes it a pinch.
    if (!event.isPrimary) this.pressed = null;
    else if (event.button === 0) this.pressed = { x: event.offsetX, y: event.offsetY };
  };

  private readonly handleMove = (event: PointerEvent): void => {
    this.pointer = { x: event.offsetX, y: event.offsetY };
  };

  private readonly handleLeave = (): void => {
    this.pointer = null;
  };

  private readonly handleCancel = (): void => {
    this.pressed = null;
    this.pointer = null;
  };

  private readonly handleUp = (event: PointerEvent): void => {
    const start = this.pressed;
    this.pressed = null;
    const end = { x: event.offsetX, y: event.offsetY };
    const slack = event.pointerType === 'touch' ? FINGER_DRAG_PIXELS : DRAG_PIXELS;
    if (!start || Math.hypot(end.x - start.x, end.y - start.y) > slack) return;
    const id = this.siteAt(end);
    if (id) {
      this.events.onSite(id);
      return;
    }
    const spot = this.raycaster.ray.intersectPlane(this.ground, new Vector3());
    if (spot) this.events.onGround({ x: spot.x, z: spot.z });
  };
}
