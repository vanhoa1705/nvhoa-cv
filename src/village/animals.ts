/** The living animals of the village: figures, their shadows, and the homes they wander in. */
import {
  DetachedBindMode, DoubleSide, Group, Matrix4, MathUtils, MeshBasicMaterial, MeshStandardMaterial, NotEqualStencilFunc,
  ReplaceStencilOp, SkinnedMesh, Sphere, Vector3
} from 'three';
import { AnimalFigure } from './animal-rig';
import type { AnimalModel } from './animal-rig';
import { buffaloModel } from './buffalo';
import { catModel } from './cat';
import type { CatCoat } from './cat';
import { dogModel } from './dog';
import type { DogCoat } from './dog';
import { henModel } from './hen';
import type { Feathers } from './hen';
import { Herd, NATURE } from './herd';
import type { Beast, Home, Kind } from './herd';
import { PADDIES, PASTURES, STATIC_OBSTACLES, groundHeight } from './layout';
import type { Obstacle, Vec2 } from './layout';
import { randomFrom } from './random';

const home = (x: number, z: number, halfWidth: number, halfDepth: number): Home => ({ x, z, halfWidth, halfDepth });

const [WEST, EAST] = PASTURES.map(({ x, z, width, depth }) => home(x, z, width / 2 - 1.4, depth / 2 - 1.4));
const FLOODED = home(10.5, 48, 4.9, 2.9);
/** Buffaloes stay outside the village: on the pastures, and one in the flooded field. */
export const BUFFALO_HOMES: readonly Home[] = [WEST, WEST, WEST, EAST, EAST, FLOODED];
/** Dogs and cats live inside the village, around the homes and the communal yard. */
export const DOG_HOMES: readonly { home: Home; coat: DogCoat }[] = [
  { home: home(3.5, 28, 3, 2.6), coat: 'yellow' },
  { home: home(0, 6, 6.5, 4.5), coat: 'black' },
  { home: home(-24, 20, 4, 3), coat: 'brindle' },
  { home: home(20, -11, 4, 3), coat: 'yellow' }
];
export const CAT_HOMES: readonly { home: Home; coat: CatCoat }[] = [
  { home: home(-4, 22.5, 3, 2), coat: 'tabby' },
  { home: home(14, 3, 2.5, 3), coat: 'calico' },
  { home: home(-19, -9, 2.5, 3), coat: 'ginger' },
  { home: home(18, 22, 3, 3), coat: 'tabby' }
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

type Look = 'buffalo' | Feathers | DogCoat | CatCoat;
const MODELS: Record<Look, () => AnimalModel> = {
  buffalo: buffaloModel,
  white: () => henModel('white'),
  red: () => henModel('red'),
  gold: () => henModel('gold'),
  yellow: () => dogModel('yellow'),
  black: () => dogModel('black'),
  brindle: () => dogModel('brindle'),
  tabby: () => catModel('tabby'),
  ginger: () => catModel('ginger'),
  calico: () => catModel('calico')
};
const SIZES: Record<Kind, readonly [min: number, max: number]> = {
  buffalo: [0.97, 1.14], hen: [0.95, 1.2], dog: [1.15, 1.3], cat: [1.25, 1.4]
};
/** How quickly each lowers its head or sits down. */
const EASE: Record<Kind, number> = { buffalo: 1.6, hen: 7, dog: 4, cat: 4 };

interface Member {
  kind: Kind;
  home: Home;
  look: Look;
}
/** Everybody who lives here, in the order of the herd. */
const FAMILY: readonly Member[] = [
  ...BUFFALO_HOMES.map((place): Member => ({ kind: 'buffalo', home: place, look: 'buffalo' })),
  ...HEN_YARDS.flatMap(({ home: yard, flock }) => FLOCK.slice(0, flock).map((look): Member => ({ kind: 'hen', home: yard, look }))),
  ...DOG_HOMES.map(({ home: place, coat }): Member => ({ kind: 'dog', home: place, look: coat })),
  ...CAT_HOMES.map(({ home: place, coat }): Member => ({ kind: 'cat', home: place, look: coat }))
];

export type AnimalModels = Map<Look, AnimalModel>;
/** Modelling takes a while, so each look is a piece of work of its own that fills `out`. */
export const modelSteps = (out: AnimalModels): (() => void)[] =>
  (Object.keys(MODELS) as Look[]).map((look) => () => void out.set(look, MODELS[look]()));

/** Metres within which an animal has a shadow; those of small ones vanish sooner. */
const SHADOW_LIMIT: Record<Kind, number> = { buffalo: 70, dog: 40, cat: 35, hen: 35 };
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
  for (const { kind, home: place } of FAMILY) herd.add(kind, place);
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

  /** The animals take the models over. `sun` points from the ground to the sun. While `calm`, nobody walks. */
  constructor(
    private readonly models: AnimalModels,
    plants: readonly Obstacle[],
    private readonly sun: Vector3,
    private readonly calm: boolean
  ) {
    this.herd = settle(plants);
    const rand = randomFrom(78);
    this.residents = this.herd.beasts.map((beast, i) => {
      const model = models.get(FAMILY[i].look)!;
      const figure = new AnimalFigure(model, this.skin);
      const scale = rand(...SIZES[beast.kind]);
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
      r.eat = MathUtils.damp(r.eat, beast.eating && !beast.goal ? 1 : 0, EASE[beast.kind], dt);
      const ground = groundHeight(beast);
      r.height = dt > 0 ? MathUtils.damp(r.height, ground, 14, dt) : ground;
      r.figure.place(this.spot.set(beast.x, r.height, beast.z), beast.heading, r);
      this.throwShadow(r);
    }
  }

  /** Far away a shadow is too small to be seen. */
  updateDetail(camera: Vector3): void {
    for (const { beast, shadow } of this.residents) {
      shadow.visible = Math.hypot(beast.x - camera.x, camera.y, beast.z - camera.z) < SHADOW_LIMIT[beast.kind];
    }
  }

  dispose(): void {
    for (const { figure } of this.residents) figure.dispose();
    for (const { shape } of this.models.values()) shape.dispose();
    this.skin.dispose();
    this.shade.dispose();
    this.root.clear();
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
    const floor = beast.home === FLOODED ? FIELD : height;
    const y = floor + 0.012;
    shadow.matrix.set(1, dx, 0, -dx * floor, 0, 0, 0, y, 0, dz, 1, -dz * floor, 0, 0, 0, 1);
    shadow.updateMatrixWorld(true);
    shadow.boundingSphere!.center.set(beast.x, height, beast.z);
    shadow.boundingSphere!.radius = NATURE[beast.kind].radius * 2.2 * scale;
  }
}
