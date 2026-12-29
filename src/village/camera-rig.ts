/** Moves the camera: overview first, then behind the visitor. The visitor can turn and zoom at any time. */
import { MathUtils, PerspectiveCamera, Vector3 } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { pullOut } from './hollow';
import type { Hollow } from './hollow';
import type { Vec2 } from './layout';

type Mode = 'overview' | 'follow';

interface Flight {
  progress: number;
  duration: number;
  position: Vector3;
  target: Vector3;
}

/** Aims west of the middle, so that the menu on the left does not cover the village. */
const OVERVIEW = { target: new Vector3(-6, 3, 0), offset: new Vector3(0, 49, 86), farthest: 130 };
const FOLLOW = { eyeHeight: 1.4, offset: new Vector3(3, 11.1, 17), farthest: 60 };
/** The overview is framed for this shape of window; narrower ones step back. */
const FRAMED_ASPECT = 1.6;
/** Half the width an upright screen has to show, for every metre of distance: all landmarks, but not the fields beside them. */
const UPRIGHT_HALF_WIDTH = 0.34;
const UPRIGHT_FOV = 56;
const UPRIGHT_FOLLOW = 1.2;

/** How a window of this shape looks at the village: lens in degrees, and how many times further away than usual. */
export function framing(aspect: number): { fov: number; overview: number; follow: number } {
  if (aspect >= 1) return { fov: 32, overview: Math.max(1, FRAMED_ASPECT / aspect), follow: 1 };
  const halfWidth = Math.tan(MathUtils.degToRad(UPRIGHT_FOV / 2)) * aspect;
  return { fov: UPRIGHT_FOV, overview: Math.max(1, UPRIGHT_HALF_WIDTH / halfWidth), follow: UPRIGHT_FOLLOW };
}

const INTRO_HOLD = 2.5;
const FLIGHT_SECONDS = 2;
const SHORT_FLIGHT_SECONDS = 0.6;
const SKIP_EVENTS = ['pointerdown', 'wheel'] as const;

/** Turns keyboard input so that "up" always leads away from the camera. */
export function rotateInput(input: Vec2, yaw: number): Vec2 {
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  return { x: input.x * cos + input.z * sin, z: input.z * cos - input.x * sin };
}

export class CameraRig {
  /** Where the visitor put the camera. The real one stays closer while a building is in the way. */
  private readonly wanted = new PerspectiveCamera();
  private readonly controls: OrbitControls;
  private readonly walker = new Vector3();
  private hollows: readonly Hollow[] = [];
  private mode: Mode = 'overview';
  private flight: Flight | null = null;
  /** Seconds left of the opening view; null once the opening is over. */
  private hold: number | null = null;

  constructor(
    private readonly camera: PerspectiveCamera,
    private readonly dom: HTMLElement,
    private readonly reducedMotion: boolean
  ) {
    this.controls = new OrbitControls(this.wanted, dom);
    this.controls.enablePan = false;
    this.controls.enableDamping = true;
    this.controls.minDistance = 7;
    this.controls.maxPolarAngle = 1.4;
    for (const type of SKIP_EVENTS) dom.addEventListener(type, this.skipIntro, { passive: true });
    dom.ownerDocument.addEventListener('keydown', this.skipIntro);
    this.land();
  }

  /** Direction from the target to the camera, around Y; 0 means the camera stands south and looks north. */
  get yaw(): number {
    const { position } = this.wanted;
    const { target } = this.controls;
    return Math.atan2(position.x - target.x, position.z - target.z);
  }

  /** True while the opening plays. */
  get inIntro(): boolean {
    return this.hold !== null;
  }

  /** Keeps the camera out of these from now on. */
  avoid(hollows: readonly Hollow[]): void {
    this.hollows = hollows;
  }

  set enabled(enabled: boolean) {
    this.controls.enabled = enabled;
  }

  playIntro(): void {
    this.fly('overview', 0);
    this.hold = this.reducedMotion ? 0 : INTRO_HOLD;
  }

  showOverview(): void {
    this.hold = null;
    this.fly('overview', FLIGHT_SECONDS);
  }

  follow(): void {
    this.hold = null;
    this.fly('follow', FLIGHT_SECONDS);
  }

  update(dt: number, target: Vec2): void {
    const dx = target.x - this.walker.x;
    const dz = target.z - this.walker.z;
    this.walker.set(target.x, FOLLOW.eyeHeight, target.z);
    if (this.hold !== null && !(this.flight && this.mode === 'follow')) {
      this.hold -= dt;
      if (this.hold <= 0) this.fly('follow', FLIGHT_SECONDS);
    }
    if (this.flight) {
      this.advance(this.flight, dt);
      return;
    }
    if (this.mode === 'follow') {
      this.controls.target.x += dx;
      this.controls.target.z += dz;
      this.wanted.position.x += dx;
      this.wanted.position.z += dz;
    }
    this.controls.update();
    this.place();
  }

  dispose(): void {
    for (const type of SKIP_EVENTS) this.dom.removeEventListener(type, this.skipIntro);
    this.dom.ownerDocument.removeEventListener('keydown', this.skipIntro);
    this.controls.dispose();
  }

  private readonly skipIntro = (): void => {
    if (this.hold === null) return;
    this.hold = null;
    this.fly('follow', SHORT_FLIGHT_SECONDS);
  };

  private fly(mode: Mode, seconds: number): void {
    this.mode = mode;
    this.flight = {
      progress: 0,
      duration: this.reducedMotion ? 0 : seconds,
      position: this.wanted.position.clone(),
      target: this.controls.target.clone()
    };
  }

  private destination(): { position: Vector3; target: Vector3 } {
    const { overview, follow } = framing(this.camera.aspect);
    if (this.mode === 'follow') {
      return { target: this.walker.clone(), position: this.walker.clone().addScaledVector(FOLLOW.offset, follow) };
    }
    const target = OVERVIEW.target.clone();
    // An upright screen has no menu on the left.
    if (this.camera.aspect < 1) target.x = 0;
    return { target, position: target.clone().addScaledVector(OVERVIEW.offset, overview) };
  }

  private advance(flight: Flight, dt: number): void {
    flight.progress = flight.duration > 0 ? Math.min(1, flight.progress + dt / flight.duration) : 1;
    if (flight.progress === 1) {
      this.land();
      return;
    }
    const { position, target } = this.destination();
    const t = MathUtils.smootherstep(flight.progress, 0, 1);
    this.wanted.position.lerpVectors(flight.position, position, t);
    this.controls.target.lerpVectors(flight.target, target, t);
    this.wanted.lookAt(this.controls.target);
    this.place();
  }

  private land(): void {
    const { position, target } = this.destination();
    this.flight = null;
    if (this.mode === 'follow') this.hold = null;
    this.wanted.position.copy(position);
    this.controls.target.copy(target);
    this.controls.maxDistance = this.mode === 'follow' ? FOLLOW.farthest : Math.max(OVERVIEW.farthest, position.distanceTo(target));
    this.controls.update();
    this.place();
  }

  private place(): void {
    const { position, quaternion } = this.camera;
    position.copy(this.wanted.position);
    quaternion.copy(this.wanted.quaternion);
    // Moving straight ahead leaves the direction of view as it is. A flight passes quickly and must not jump.
    if (this.mode === 'follow' && !this.flight) pullOut(this.hollows, position, this.controls.target);
  }
}
