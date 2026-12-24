/** The running 3D scene: renderer, light, frame loop. React talks to this class only. */
import {
  ACESFilmicToneMapping, Color, DirectionalLight, Fog, HemisphereLight, PCFShadowMap, PerspectiveCamera, Scene, Vector3,
  WebGLRenderer
} from 'three';
import { CameraRig, rotateInput } from './camera-rig';
import { Character } from './character';
import { SITES, STATIC_OBSTACLES, bridgeHeight } from './layout';
import type { Vec2 } from './layout';
import { NavGrid } from './navigation';
import { Picker } from './picker';
import { plantObstacles } from './scatter';
import { Visitor } from './visitor';
import { VillageWorld } from './world';

export interface SceneEvents {
  onSiteClick(id: string): void;
  onHover(id: string | null): void;
  onArrive(id: string): void;
  onLeave(id: string): void;
  onProgress(done: number, total: number): void;
  onContextLost(): void;
  /** After every drawn frame: the moment to move name signs. */
  onFrame(): void;
}

const SKY = '#cfe4e6';
/** Trees within this distance cast full shadows; the rest use their light shape. */
const SHADOW_RADIUS = 40;
const LIMITS = { nearLimit: 38, grassLimit: 46 };

const STANDING: Vec2 = { x: 0, z: 0 };
/** Longest frame the animations follow; after a pause they carry on from where they were. */
const LONGEST_FRAME = 0.1;

/** Lets the browser paint and handle input between two pieces of work. */
const breathe = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

export class VillageScene {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(32, 1, 0.3, 500);
  private readonly projected = new Vector3();
  private readonly rig: CameraRig;
  private readonly character = new Character();
  private world: VillageWorld | null = null;
  private visitor: Visitor | null = null;
  private picker: Picker | null = null;
  private input: Vec2 = STANDING;
  private paused = false;
  private lastFrame = 0;
  private frameId = 0;
  private disposed = false;

  static supported(): boolean {
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return gl !== null;
  }

  /** Builds the village in small steps. Rejects when `signal` is aborted, leaving nothing behind. */
  static async create(canvas: HTMLCanvasElement, events: SceneEvents, signal: AbortSignal): Promise<VillageScene> {
    await breathe();
    signal.throwIfAborted();
    const scene = new VillageScene(canvas, events);
    try {
      await scene.build(signal);
      return scene;
    } catch (error) {
      scene.dispose();
      throw error;
    }
  }

  private constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly events: SceneEvents
  ) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.scene.background = new Color(SKY);
    this.scene.fog = new Fog(SKY, 95, 230);
    this.addLights();
    this.scene.add(this.character.group);
    this.rig = new CameraRig(this.camera, canvas, matchMedia('(prefers-reduced-motion: reduce)').matches);
    canvas.addEventListener('webglcontextlost', this.handleContextLost);
  }

  resize(width: number, height: number, pixelRatio: number): void {
    if (this.disposed || width <= 0 || height <= 0) return;
    this.renderer.setPixelRatio(Math.min(pixelRatio, 1.5));
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  walkTo(siteId: string): void {
    this.visitor?.walkTo(siteId);
  }

  /** Moves the visitor to a landmark at once and looks at them there. */
  standAt(siteId: string): void {
    this.visitor?.standAt(siteId);
    this.rig.follow();
  }

  /** Held direction as seen on screen: x to the right, z towards the viewer, length up to 1. */
  setInput(direction: Vec2): void {
    this.input = direction;
  }

  /** While paused the visitor stands still and the camera ignores the pointer. */
  setPaused(paused: boolean): void {
    this.paused = paused;
    this.rig.enabled = !paused;
  }

  showOverview(): void {
    this.rig.showOverview();
  }

  follow(): void {
    this.rig.follow();
  }

  /** Reports where each name sign belongs, in CSS pixels from the top left of the canvas. */
  projectLabels(write: (id: string, x: number, y: number, visible: boolean) => void): void {
    const { clientWidth, clientHeight } = this.canvas;
    for (const { id, x, z, labelHeight } of SITES) {
      const p = this.projected.set(x, labelHeight, z).project(this.camera);
      write(id, ((p.x + 1) / 2) * clientWidth, ((1 - p.y) / 2) * clientHeight, p.z < 1);
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    this.canvas.removeEventListener('webglcontextlost', this.handleContextLost);
    this.picker?.dispose();
    this.rig.dispose();
    this.character.dispose();
    this.world?.dispose();
    this.scene.clear();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }

  private addLights(): void {
    const sun = new DirectionalLight('#ffe2b0', 3.6);
    sun.position.set(-48, 62, 30);
    sun.castShadow = true;
    sun.shadow.mapSize.set(4096, 4096);
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.06;
    Object.assign(sun.shadow.camera, { left: -62, right: 62, top: 58, bottom: -58, near: 1, far: 190 });
    this.scene.add(new HemisphereLight('#dcecff', '#7f8a4c', 1.35), sun);
  }

  private async build(signal: AbortSignal): Promise<void> {
    const world = new VillageWorld();
    this.world = world;
    this.scene.add(world.root);
    const work: (() => void | Promise<unknown>)[] = [
      ...world.steps(),
      () => this.addVisitor(world),
      () => this.renderer.compileAsync(this.scene, this.camera),
      () => this.drawShadows(world)
    ];
    for (const [i, run] of work.entries()) {
      this.events.onProgress(i, work.length);
      await breathe();
      signal.throwIfAborted();
      await run();
      signal.throwIfAborted();
    }
    this.events.onProgress(work.length, work.length);
    this.rig.playIntro();
    this.lastFrame = performance.now();
    this.frameId = requestAnimationFrame(this.frame);
  }

  private addVisitor(world: VillageWorld): void {
    const grid = new NavGrid([...STATIC_OBSTACLES, ...plantObstacles(world.scatter)]);
    const visitor = new Visitor(grid, this.events);
    this.visitor = visitor;
    this.picker = new Picker(this.camera, this.canvas, {
      onSite: (id) => this.events.onSiteClick(id),
      onGround: (spot) => visitor.walkToSpot(spot),
      onHover: (id) => this.events.onHover(id)
    });
  }

  /** The village stands still, so its shadows are drawn once. */
  private drawShadows(world: VillageWorld): void {
    world.showForShadow(SHADOW_RADIUS);
    this.renderer.shadowMap.needsUpdate = true;
    this.renderer.render(this.scene, this.camera);
  }

  private readonly frame = (now: number): void => {
    this.frameId = requestAnimationFrame(this.frame);
    const dt = Math.min((now - this.lastFrame) / 1000, LONGEST_FRAME);
    this.lastFrame = now;
    if (document.hidden || dt <= 0) return;
    this.moveVisitor(dt);
    this.picker?.updateHover();
    this.world?.animateWater(now / 1000);
    this.world?.updateDetail(this.camera.position, LIMITS);
    this.renderer.render(this.scene, this.camera);
    this.events.onFrame();
  };

  private moveVisitor(dt: number): void {
    if (!this.visitor) return;
    const { walker } = this.visitor;
    if (this.paused) walker.moving = false;
    else this.visitor.step(rotateInput(this.input, this.rig.yaw), dt);
    this.character.update(dt, walker, bridgeHeight(walker));
    this.rig.update(dt, walker);
  }

  private readonly handleContextLost = (event: Event): void => {
    event.preventDefault();
    cancelAnimationFrame(this.frameId);
    this.events.onContextLost();
  };
}
