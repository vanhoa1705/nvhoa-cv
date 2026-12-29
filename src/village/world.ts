/** Everything that stands still: builds it piece by piece and picks the detail to draw. */
import { Group, Mesh } from 'three';
import type { BufferGeometry, Material, Vector3 } from 'three';
import { emptyStructure, thatchBundle, thatchBundleFar } from './builder';
import type { Structure } from './builder';
import { ChunkedField, instancedChunks, placementInstance, solidChunks } from './chunks';
import type { Instance } from './chunks';
import { paint, roofTile, roofTileFar } from './geometry';
import type { Hollow } from './hollow';
import { groundSolids, groundSurfaces, land } from './ground';
import type { Surface } from './ground';
import { structureSteps } from './landmarks';
import { BANYAN } from './layout';
import { CLUSTER_SPOT, SPRAY_SPOT, createMaterials } from './materials';
import type { VillageMaterials } from './materials';
import { banyan, grassTuft, meadowFlower, pebble, plantModel, riceTuft, shrubBlossom, treeInOne } from './plants';
import type { PlantKind } from './plants';
import { emptyScatter, scatterSteps } from './scatter';
import type { Placement, Scatter } from './scatter';

const PLANT_CELL = 16;
/** Squares half out of the picture are drawn whole: smaller ones waste less, but each one costs a draw call. */
const OPEN_CELL = 12;
const SOLID_CELL = 12;
const BLOSSOM_TINTS = ['#ff9fc0', '#ffd84a', '#ffffff'];

export interface DetailLimits {
  /** Metres within which plants show every leaf. */
  nearLimit: number;
  /** Metres within which grass and meadow flowers show at all. */
  grassLimit: number;
  /** Metres within which every roof tile and straw is round and thick. */
  roofLimit: number;
}

export class VillageWorld {
  readonly root = new Group();
  readonly materials: VillageMaterials = createMaterials();
  /** Empty until the first steps have run. */
  readonly scatter: Scatter = emptyScatter();
  /** Insides of the buildings; empty until the first steps have run. */
  readonly hollows: Hollow[] = [];
  private readonly plants: ChunkedField[] = [];
  private readonly meadow: ChunkedField[] = [];
  private readonly roofs: ChunkedField[] = [];
  private readonly geometries: BufferGeometry[] = [];
  private readonly cleanups: (() => void)[] = [];

  /** Pieces of building work; run them in order, letting the page breathe in between. */
  steps(): (() => void)[] {
    const { solid, bark, leaf, shrubLeaf, bambooLeaf, blossom } = this.materials;
    const { scatter } = this;
    const { plants } = scatter;
    const structures = emptyStructure();
    return [
      ...scatterSteps(scatter),
      () => this.addGround(),
      ...structureSteps(structures),
      () => this.addStructures(structures),
      ...(['broad-a', 'broad-b', 'broad-c'] as const).map((kind) => () => this.addPlants(kind, plants[kind], bark, leaf)),
      () => this.addPlants('bamboo', plants.bamboo, bark, bambooLeaf),
      () => {
        this.addPlants('areca', plants.areca, solid);
        this.addPlants('banana', plants.banana, solid);
      },
      () => {
        this.addPlants('shrub', plants.shrub, bark, shrubLeaf);
        this.addBanyan();
      },
      () => {
        const blooming = plants.shrub
          .filter((_, i) => i % 3 === 0)
          .map((p, i) => placementInstance({ ...p, tint: BLOSSOM_TINTS[i % BLOSSOM_TINTS.length] }));
        this.addField(this.meadow, shrubBlossom(), blossom, blooming, OPEN_CELL);
        this.addField(this.meadow, meadowFlower(), solid, scatter.flowers.map(placementInstance), OPEN_CELL);
      },
      () => this.addField(this.meadow, grassTuft(), solid, scatter.grass.map(placementInstance), OPEN_CELL),
      // Part of the ground pattern, so these never disappear.
      () => this.addInstances(riceTuft(), scatter.rice.map(placementInstance), false),
      () => this.addInstances(pebble(), scatter.pebbles.map(placementInstance), false)
    ];
  }

  updateDetail(camera: Vector3, { nearLimit, grassLimit, roofLimit }: DetailLimits): void {
    for (const field of this.plants) field.update(camera, nearLimit);
    for (const field of this.meadow) field.update(camera, grassLimit);
    for (const field of this.roofs) field.update(camera, roofLimit);
  }

  showForShadow(radius: number): void {
    for (const field of [...this.plants, ...this.roofs]) field.showForShadow(radius);
  }

  /** Drifting ripples; `seconds` since the scene started. */
  animateWater(seconds: number): void {
    this.materials.water.map?.offset.set(seconds / 60, seconds / 90);
  }

  dispose(): void {
    for (const field of [...this.plants, ...this.meadow, ...this.roofs]) field.dispose();
    for (const cleanup of this.cleanups) cleanup();
    for (const geometry of this.geometries) geometry.dispose();
    this.materials.dispose();
    this.root.clear();
  }

  private keep(geometry: BufferGeometry): BufferGeometry {
    this.geometries.push(geometry);
    return geometry;
  }

  private addMesh(geometry: BufferGeometry, material: Material, castShadow: boolean): Mesh {
    const mesh = new Mesh(this.keep(geometry), material);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    this.root.add(mesh);
    return mesh;
  }

  private addGround(): void {
    this.addMesh(land(), this.materials.grass, false);
    for (const [name, geometry] of Object.entries(groundSurfaces())) {
      this.addMesh(geometry, this.materials[name as Surface], false);
    }
  }

  private addStructures({ solids, tiles, thatch, hollows }: Structure): void {
    this.hollows.push(...hollows);
    for (const chunk of solidChunks([...solids, ...groundSolids()], SOLID_CELL)) {
      this.addMesh(chunk, this.materials.solid, true);
    }
    const tile = roofTile(1, 1, 0.075);
    tile.deleteAttribute('uv');
    this.addField(this.roofs, paint(tile, '#ffffff'), this.materials.solid, tiles, OPEN_CELL, roofTileFar(1, 1, 0.075));
    this.addField(this.roofs, thatchBundle(), this.materials.solid, thatch, OPEN_CELL, thatchBundleFar());
  }

  private addInstances(geometry: BufferGeometry, instances: readonly Instance[], castShadow = true): void {
    for (const mesh of instancedChunks(this.keep(geometry), this.materials.solid, instances, OPEN_CELL, castShadow)) {
      this.root.add(mesh);
      this.cleanups.push(() => mesh.dispose());
    }
  }

  private addPlants(kind: PlantKind, placements: readonly Placement[], wood: Material, leaf?: Material): void {
    const near = plantModel(kind, 'near');
    const far = plantModel(kind, 'far');
    const instances = placements.map(placementInstance);
    if (!near.leaf || !far.leaf || !leaf) {
      this.addField(this.plants, near.wood, wood, instances, PLANT_CELL, far.wood);
      return;
    }
    const spot = kind === 'bamboo' ? SPRAY_SPOT : CLUSTER_SPOT;
    this.addField(this.plants, near.wood, wood, instances, PLANT_CELL);
    this.addField(this.plants, near.leaf, leaf, instances, PLANT_CELL, treeInOne({ leaf: far.leaf, wood: far.wood }, spot));
  }

  private addField(
    group: ChunkedField[],
    near: BufferGeometry,
    material: Material,
    instances: readonly Instance[],
    cell: number,
    far: BufferGeometry | null = null
  ): void {
    this.keep(near);
    if (far) this.keep(far);
    const castShadow = group !== this.meadow;
    group.push(new ChunkedField(this.root, { near, far, material, instances, cell, castShadow }));
  }

  private addBanyan(): void {
    const { leaf, wood } = banyan();
    this.addMesh(leaf.translate(BANYAN.x, 0, BANYAN.z), this.materials.leaf, true);
    this.addMesh(wood.translate(BANYAN.x, 0, BANYAN.z), this.materials.bark, true);
  }
}
