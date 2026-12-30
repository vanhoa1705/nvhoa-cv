/** The running 3D scene: renderer, light, frame loop. React talks to this class only. */
import {
  ACESFilmicToneMapping, Color, DirectionalLight, Fog, HemisphereLight, PCFShadowMap, PerspectiveCamera, Quaternion, Scene,
  Vector3, WebGLRenderer
} from 'three';
import { Animals, modelSteps } from './animals';
import type { AnimalModels } from './animals';
import { CameraRig, framing, rotateInput } from './camera-rig';
import { Character } from './character';
import { SITES, STATIC_OBSTACLES, bridgeHeight } from './layout';
import type { Vec2 } from './layout';
import type { Walker } from './movement';
import { NavGrid } from './navigation';
import { Picker } from './picker';
import { QUALITY, QualityGovernor, needsDrawing, pixelRatioFor } from './quality';
import type { QualityLevel } from './quality';
import { plantObstacles } from './scatter';
import { Visitor } from './visitor';
import { VillageWorld } from './world';

export interface SceneEvents {
  onSiteClick(id: string): void;
  onHover(id: string | null): void;
  onArrive(id: string): void;
  onLeave(id: string): void;
  onProgress(done: number, total: number): void;
  /** The scene lowered its own graphics level because the machine is too slow. */
  onQuality(level: QualityLevel): void;
  onContextLost(): void;
  /** After every drawn frame: the moment to move name signs. */
  onFrame(): void;
}

const SKY = '#cfe4e6';
/** Direction from the village to the sun, in metres to the lamp. */
const SUN = new Vector3(-48, 62, 30);
const HAZE = { near: 95, far: 230 };
/** Trees within this distance cast full shadows; the rest use their light shape. */
const SHADOW_RADIUS = 40;

type Point3 = Vec2 & { y: number };

const STANDING: Vec2 = { x: 0, z: 0 };
/** Longest frame the animations follow; after a pause they carry on from where they were. */
const LONGEST_FRAME = 0.1;
/** Building work goes on this long, in milliseconds, before the page gets a turn. */
const WORK_SLICE = 12;
/** Camera moves smaller than this, in metres or as a share of a turn, cannot be seen. */
const UNSEEN = 1e-4;

/** Lets the browser paint and handle input between two pieces of work. */
const breathe = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

export class VillageScene {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly haze = new Fog(SKY, HAZE.near, HAZE.far);
  private readonly camera = new PerspectiveCamera(32, 1, 0.3, 500);
  private readonly projected = new Vector3();
  private readonly rig: CameraRig;
  private readonly character = new Character();
  private world: VillageWorld | null = null;
  private animals: Animals | null = null;
  private visitor: Visitor | null = null;
  private picker: Picker | null = null;
  private input: Vec2 = STANDING;
  private level: QualityLevel = 'high';
  private governor = new QualityGovernor('high', false);
  private screen = { width: 1, height: 1, pixelRatio: 1 };
  private paused = false;
  private lastFrame = 0;
  /** What the picture on screen shows. */
  private readonly drawn = { at: 0, position: new Vector3(), turn: new Quaternion(), moving: false };
  /** Set when the picture is out of date for another reason than movement. */
  private stale = true;
  private frameId = 0;
  private readonly reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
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
    this.renderer = new WebGLRenderer({ canvas, antialias: true, stencil: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.scene.background = new Color(SKY);
    this.scene.fog = this.haze;
    this.addLights();
    this.scene.add(this.character.group);
    this.rig = new CameraRig(this.camera, canvas, this.reducedMotion);
    canvas.addEventListener('webglcontextlost', this.handleContextLost);
  }

  resize(width: number, height: number, pixelRatio: number): void {
    if (this.disposed || width <= 0 || height <= 0) return;
    const { screen } = this;
    const ratio = pixelRatioFor(this.level, width, height, pixelRatio);
    // Setting the size again, even the same one, throws the picture away.
    if (width === screen.width && height === screen.height && ratio === this.renderer.getPixelRatio()) return;
    this.screen = { width, height, pixelRatio };
    this.renderer.setDrawingBufferSize(width, height, ratio);
    this.stale = true;
    this.camera.aspect = width / height;
    const { fov, overview } = framing(this.camera.aspect);
    this.camera.fov = fov;
    // The haze starts behind the village, however far the overview steps back.
    this.haze.near = HAZE.near * overview;
    this.haze.far = HAZE.far * overview;
    this.camera.updateProjectionMatrix();
  }

  /** Where the visitor is and the way ahead of them; changes in every frame. */
  get walker(): Readonly<Walker> | null {
    return this.visitor?.walker ?? null;
  }

  /** Uses this level from now on; a `locked` one is never lowered automatically. */
  setQuality(level: QualityLevel, locked: boolean): void {
    this.governor = new QualityGovernor(level, locked);
    this.applyLevel(level);
  }

  /** Draws one fixed view over and over and waits for the graphics card each time. Leaves the scene as it was. */
  measure(level: QualityLevel, from: Point3, to: Point3, frames: number): { ms: number; triangles: number; calls: number } {
    const before = { level: this.level, position: this.camera.position.clone(), turn: this.camera.quaternion.clone() };
    const gl = this.renderer.getContext();
    const pixel = new Uint8Array(4);
    const draw = (count: number) => {
      for (let i = 0; i < count; i++) {
        this.renderer.render(this.scene, this.camera);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      }
    };
    this.applyLevel(level);
    this.camera.position.set(from.x, from.y, from.z);
    this.camera.lookAt(to.x, to.y, to.z);
    this.world?.updateDetail(this.camera.position, QUALITY[level]);
    this.animals?.updateDetail(this.camera.position);
    draw(4);
    const start = performance.now();
    draw(frames);
    const ms = (performance.now() - start) / frames;
    const { triangles, calls } = this.renderer.info.render;
    this.camera.position.copy(before.position);
    this.camera.quaternion.copy(before.turn);
    this.applyLevel(before.level);
    this.stale = true;
    return { ms, triangles, calls };
  }

  walkTo(siteId: string): void {
    this.visitor?.walkTo(siteId);
  }

  /** Moves the visitor to a landmark at once and looks at them there. */
  standAt(siteId: string): void {
    this.visitor?.standAt(siteId);
    this.stale = true;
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

  /**
   * Reports where each name sign belongs, in CSS pixels from the top left of the canvas. A landmark counts as visible
   * when its top or its foot is in the picture, so `y` can lie above the canvas for a tall one seen from close by.
   */
  projectLabels(write: (id: string, x: number, y: number, visible: boolean) => void): void {
    const { clientWidth, clientHeight } = this.canvas;
    const p = this.projected;
    const inPicture = () => p.z < 1 && Math.abs(p.x) < 1 && Math.abs(p.y) < 1;
    for (const { id, x, z, labelHeight } of SITES) {
      p.set(x, 0, z).project(this.camera);
      const footVisible = inPicture();
      p.set(x, labelHeight, z).project(this.camera);
      const visible = inPicture() || (footVisible && p.z < 1);
      write(id, ((p.x + 1) / 2) * clientWidth, ((1 - p.y) / 2) * clientHeight, visible);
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
    this.animals?.dispose();
    this.world?.dispose();
    this.scene.clear();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }

  private addLights(): void {
    const sun = new DirectionalLight('#ffe2b0', 3.6);
    sun.position.copy(SUN);
    sun.castShadow = true;
    // Phones have little graphics memory.
    const shadowSize = matchMedia('(pointer: coarse)').matches ? 2048 : 4096;
    sun.shadow.mapSize.set(shadowSize, shadowSize);
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.06;
    Object.assign(sun.shadow.camera, { left: -62, right: 62, top: 58, bottom: -58, near: 1, far: 190 });
    this.scene.add(new HemisphereLight('#dcecff', '#7f8a4c', 1.35), sun);
  }

  private async build(signal: AbortSignal): Promise<void> {
    await breathe();
    signal.throwIfAborted();
    const world = new VillageWorld();
    this.world = world;
    const models: AnimalModels = new Map();
    this.scene.add(world.root);
    const work: (() => void | Promise<unknown>)[] = [
      ...world.steps(),
      () => this.addVisitor(world),
      ...modelSteps(models),
      () => this.addAnimals(world, models),
      () => this.renderer.compileAsync(this.scene, this.camera),
      () => this.drawShadows(world)
    ];
    let sliceStart = -Infinity;
    for (const [i, run] of work.entries()) {
      if (performance.now() - sliceStart > WORK_SLICE) {
        this.events.onProgress(i, work.length);
        await breathe();
        signal.throwIfAborted();
        sliceStart = performance.now();
      }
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
    this.rig.avoid(world.hollows);
    this.visitor = visitor;
    this.picker = new Picker(this.camera, this.canvas, {
      onSite: (id) => this.events.onSiteClick(id),
      onGround: (spot) => visitor.walkToSpot(spot),
      onHover: (id) => this.events.onHover(id)
    });
  }

  private addAnimals(world: VillageWorld, models: AnimalModels): void {
    this.animals = new Animals(models, plantObstacles(world.scatter), SUN, this.reducedMotion);
    this.scene.add(this.animals.root);
  }

  /** The village stands still, so its shadows are drawn once. */
  private drawShadows(world: VillageWorld): void {
    world.showForShadow(SHADOW_RADIUS);
    // Only the figure and the animals move from here on; they place themselves, so the scene no longer works out a thousand unchanged places per frame.
    this.scene.updateMatrixWorld();
    this.scene.matrixWorldAutoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    this.renderer.render(this.scene, this.camera);
  }

  private readonly frame = (now: number): void => {
    this.frameId = requestAnimationFrame(this.frame);
    const elapsed = now - this.lastFrame;
    this.lastFrame = now;
    if (document.hidden || elapsed <= 0) return;
    const dt = Math.min(elapsed / 1000, LONGEST_FRAME);
    // Rare pictures of a still village say nothing about the speed of the machine.
    if (this.drawn.moving) this.watchSpeed(elapsed);
    this.moveVisitor(dt);
    this.picker?.updateHover();
    this.drawn.moving = this.isMoving();
    const changed = this.drawn.moving || this.stale;
    if (!needsDrawing({ changed, paused: this.paused, sinceDrawn: now - this.drawn.at })) return;
    this.stale = false;
    this.drawn.at = now;
    this.drawn.position.copy(this.camera.position);
    this.drawn.turn.copy(this.camera.quaternion);
    this.world?.animateWater(now / 1000);
    this.world?.updateDetail(this.camera.position, QUALITY[this.level]);
    this.animals?.updateDetail(this.camera.position);
    this.renderer.render(this.scene, this.camera);
    this.events.onFrame();
  };

  /** Compares with the picture on screen, so that slow movements add up until they show. */
  private isMoving(): boolean {
    const { position, quaternion } = this.camera;
    return (
      this.character.moving ||
      position.distanceTo(this.drawn.position) > UNSEEN ||
      quaternion.angleTo(this.drawn.turn) > UNSEEN
    );
  }

  /** The opening flight shows the whole village at once, which says little about the walk that follows. */
  private watchSpeed(elapsed: number): void {
    const lower = this.governor.frame(elapsed, this.rig.inIntro);
    if (!lower) return;
    this.applyLevel(lower);
    this.events.onQuality(lower);
  }

  private applyLevel(level: QualityLevel): void {
    // Resizing clears the picture, so not without need.
    if (level === this.level) return;
    this.level = level;
    const { width, height, pixelRatio } = this.screen;
    this.resize(width, height, pixelRatio);
  }

  private moveVisitor(dt: number): void {
    if (!this.visitor) return;
    const { walker } = this.visitor;
    if (this.paused) walker.moving = false;
    else {
      this.visitor.step(rotateInput(this.input, this.rig.yaw), dt);
      this.animals?.update(dt, walker);
    }
    this.character.update(dt, walker, bridgeHeight(walker));
    this.character.group.updateMatrixWorld();
    this.rig.update(dt, walker);
  }

  private readonly handleContextLost = (event: Event): void => {
    event.preventDefault();
    cancelAnimationFrame(this.frameId);
    this.events.onContextLost();
  };
}
