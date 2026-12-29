/** The living animals of the village: figures, their shadows, and the homes they wander in. */
import {
  DetachedBindMode, DoubleSide, Group, Matrix4, MathUtils, MeshBasicMaterial, MeshStandardMaterial, NotEqualStencilFunc,
  ReplaceStencilOp, SkinnedMesh, Sphere, Vector3
} from 'three';
import { AnimalFigure } from './animal-rig';
import type { AnimalModel } from './animal-rig';
import { buffaloModel } from './buffalo';
import { henModel } from './hen';
import type { Feathers } from './hen';
import { Herd, NATURE } from './herd';
import type { Beast, Home } from './herd';
import { PADDIES, STATIC_OBSTACLES, groundHeight } from './layout';
import type { Obstacle, Vec2 } from './layout';
import { randomFrom } from './random';

const home = (x: number, z: number, halfWidth: number, halfDepth: number): Home => ({ x, z, halfWidth, halfDepth });

/** Buffaloes stay in the flooded fields: beside the gate road, in the west and in the east. */
export const BUFFALO_HOMES: readonly Home[] = [
  home(16, 49, 7, 3.2), home(16, 49, 7, 3.2), home(-37, 49, 7, 3.2), home(-37, 49, 7, 3.2), home(47, 20, 4, 9), home(47, 20, 4, 9)
];
/** Yards inside the village, each with its flock; the first bird is the rooster. */
export const HEN_YARDS: readonly { home: Home; flock: number }[] = [
  { home: home(-12.5, 9, 3.5, 4), flock: 4 },
  { home: home(13, 9, 3.5, 4), flock: 4 },
  { home: home(-5.5, 26, 4.5, 2.5), flock: 4 },
  { home: home(-16, -10, 3, 3), flock: 3 },
  { home: home(16, -10.5, 3, 3), flock: 3 }
];
const FLOCK: readonly Feathers[] = ['red', 'white', 'gold', 'gold'];
const BUFFALO_SCALE = 1.1;

/** Metres within which an animal has a shadow. */
const SHADOW_LIMIT = 70;
/** A field is a sheet of water that hides the feet; the shadow lies on it. */
const FIELD = 0.07;

interface Resident {
  beast: Beast;
  figure: AnimalFigure;
  shadow: SkinnedMesh;
  model: AnimalModel;
  scale: number;
  phase: number;
  gait: number;
  eat: number;
  time: number;
  height: number;
}

/** Homes that lie in a field ignore it as an obstacle: the banks are kept by the size of the home. */
function obstaclesForAnimals(plants: readonly Obstacle[]): Obstacle[] {
  const field = (o: Obstacle) => PADDIES.some((p) => p.x === o.x && p.z === o.z);
  return [...STATIC_OBSTACLES.filter((o) => !field(o)), ...plants];
}

/** The herd at its homes, the same on every visit. */
export function settle(plants: readonly Obstacle[]): Herd {
  const herd = new Herd(obstaclesForAnimals(plants), randomFrom(77));
  for (const place of BUFFALO_HOMES) herd.add('buffalo', place);
  for (const { home: yard, flock } of HEN_YARDS) for (let i = 0; i < flock; i++) herd.add('hen', yard);
  return herd;
}

export class Animals {
  readonly root = new Group();
  readonly herd: Herd;
  private readonly residents: Resident[];
  private readonly skin = new MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
  /** Each spot darkens once, however many legs throw a shadow on it. */
  private readonly shade = new MeshBasicMaterial({
    color: '#1c2410', transparent: true, opacity: 0.42, depthWrite: false, side: DoubleSide, fog: false,
    stencilWrite: true, stencilRef: 2, stencilFunc: NotEqualStencilFunc, stencilZPass: ReplaceStencilOp
  });
  private readonly spot = new Vector3();
  private readonly models: AnimalModel[] = [];

  /** `sun` points from the ground to the sun. While `calm`, nobody walks. */
  constructor(
    plants: readonly Obstacle[],
    private readonly sun: Vector3,
    private readonly calm: boolean
  ) {
    this.herd = settle(plants);
    const buffalo = this.keep(buffaloModel());
    const hens = { white: this.keep(henModel('white')), red: this.keep(henModel('red')), gold: this.keep(henModel('gold')) };
    const birds = HEN_YARDS.flatMap(({ flock }) => FLOCK.slice(0, flock));
    const rand = randomFrom(78);
    this.residents = this.herd.beasts.map((beast, i) => {
      const large = beast.kind === 'buffalo';
      const model = large ? buffalo : hens[birds[i - BUFFALO_HOMES.length]];
      const figure = new AnimalFigure(model, this.skin);
      const scale = large ? BUFFALO_SCALE * rand(0.88, 1.04) : rand(0.95, 1.2);
      figure.mesh.scale.setScalar(scale);
      const shadow = this.shadowOf(figure);
      this.root.add(figure.mesh, shadow);
      return {
        beast, figure, shadow, model, scale, phase: rand(0, 6), gait: 0, eat: beast.eating ? 1 : 0,
        time: rand(0, 60), height: 0
      };
    });
    this.update(0, null);
  }

  /** Moves everybody on; without a visitor they only take their places. */
  update(dt: number, visitor: Vec2 | null): void {
    if (!this.calm && visitor) this.herd.step(dt, visitor);
    for (const r of this.residents) {
      const { beast } = r;
      r.time += this.calm ? 0 : dt;
      r.phase += (beast.stride / r.scale) * r.model.steps;
      r.gait = MathUtils.damp(r.gait, dt > 0 && beast.stride > 0 ? 1 : 0, 7, dt);
      r.eat = MathUtils.damp(r.eat, beast.eating && !beast.goal ? 1 : 0, beast.kind === 'hen' ? 7 : 1.6, dt);
      const ground = beast.kind === 'buffalo' ? 0 : groundHeight(beast);
      r.height = dt > 0 ? MathUtils.damp(r.height, ground, 14, dt) : ground;
      r.figure.place(this.spot.set(beast.x, r.height, beast.z), beast.heading, r);
      this.throwShadow(r);
    }
  }

  /** Far away a shadow is too small to be seen. */
  updateDetail(camera: Vector3): void {
    for (const { beast, shadow } of this.residents) {
      shadow.visible = Math.hypot(beast.x - camera.x, camera.y, beast.z - camera.z) < SHADOW_LIMIT;
    }
  }

  dispose(): void {
    for (const { figure } of this.residents) figure.dispose();
    for (const { shape } of this.models) shape.dispose();
    this.skin.dispose();
    this.shade.dispose();
    this.root.clear();
  }

  private keep(model: AnimalModel): AnimalModel {
    this.models.push(model);
    return model;
  }

  /** The same figure once more, pressed flat onto the ground: the village's own shadows are drawn only once. */
  private shadowOf({ mesh }: AnimalFigure): SkinnedMesh {
    const shadow = new SkinnedMesh(mesh.geometry, this.shade);
    shadow.bindMode = DetachedBindMode;
    shadow.bind(mesh.skeleton, new Matrix4());
    shadow.matrixAutoUpdate = false;
    shadow.boundingSphere = new Sphere();
    return shadow;
  }

  private throwShadow({ beast, shadow, height, scale }: Resident): void {
    const [dx, dz] = [-this.sun.x / this.sun.y, -this.sun.z / this.sun.y];
    const floor = beast.kind === 'buffalo' ? FIELD : height;
    const y = floor + 0.012;
    shadow.matrix.set(1, dx, 0, -dx * floor, 0, 0, 0, y, 0, dz, 1, -dz * floor, 0, 0, 0, 1);
    shadow.updateMatrixWorld(true);
    shadow.boundingSphere!.center.set(beast.x, height, beast.z);
    shadow.boundingSphere!.radius = NATURE[beast.kind].radius * 2.2 * scale;
  }
}
