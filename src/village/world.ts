/** Everything that stands still: builds it piece by piece and picks the detail to draw. */
import { Group, Mesh } from 'three';
import type { BufferGeometry, Material, Vector3 } from 'three';
import { thatchBundle } from './builder';
import { ChunkedField, instancedChunks, placementInstance, solidChunks } from './chunks';
import type { Instance } from './chunks';
import { paint, roofTile } from './geometry';
import { groundSolids, groundSurfaces, land } from './ground';
import type { Surface } from './ground';
import { buildVillageStructures } from './landmarks';
import { BANYAN } from './layout';
import { createMaterials } from './materials';
import type { VillageMaterials } from './materials';
import { banyan, grassTuft, meadowFlower, pebble, plantModel, riceTuft, shrubBlossom } from './plants';
import type { PlantKind } from './plants';
import { scatterVillage } from './scatter';
import type { Placement, Scatter } from './scatter';

const PLANT_CELL = 16;
const OPEN_CELL = 40;
const SOLID_CELL = 20;
const BLOSSOM_TINTS = ['#ff9fc0', '#ffd84a', '#ffffff'];

export interface DetailLimits {
  /** Metres within which plants show every leaf. */
  nearLimit: number;
  /** Metres within which grass and meadow flowers show at all. */
  grassLimit: number;
}

export class VillageWorld {
  readonly root = new Group();
  readonly materials: VillageMaterials = createMaterials();
  readonly scatter: Scatter = scatterVillage();
  private readonly plants: ChunkedField[] = [];
  private readonly meadow: ChunkedField[] = [];
  private readonly geometries: BufferGeometry[] = [];
  private readonly cleanups: (() => void)[] = [];

  /** Pieces of building work; run them in order, letting the page breathe in between. */
  steps(): (() => void)[] {
    const { plants, grass, flowers, rice, pebbles } = this.scatter;
    const { solid, bark, leaf, shrubLeaf, bambooLeaf, blossom } = this.materials;
    return [
      () => this.addGround(),
      () => this.addStructures(),
      () => {
        for (const kind of ['broad-a', 'broad-b', 'broad-c'] as const) this.addPlants(kind, plants[kind], bark, leaf);
      },
      () => this.addPlants('bamboo', plants.bamboo, bark, bambooLeaf),
      () => {
        this.addPlants('areca', plants.areca, solid);
        this.addPlants('banana', plants.banana, solid);
        this.addPlants('shrub', plants.shrub, bark, shrubLeaf);
        this.addBanyan();
      },
      () => {
        const blooming = plants.shrub
          .filter((_, i) => i % 3 === 0)
          .map((p, i) => ({ ...p, tint: BLOSSOM_TINTS[i % BLOSSOM_TINTS.length] }));
        this.addField(this.meadow, shrubBlossom(), blossom, blooming, OPEN_CELL);
        this.addField(this.meadow, grassTuft(), solid, grass, OPEN_CELL);
        this.addField(this.meadow, meadowFlower(), solid, flowers, OPEN_CELL);
        // Part of the ground pattern, so these never disappear.
        this.addInstances(riceTuft(), rice.map(placementInstance), false);
        this.addInstances(pebble(), pebbles.map(placementInstance), false);
      }
    ];
  }

  updateDetail(camera: Vector3, { nearLimit, grassLimit }: DetailLimits): void {
    for (const field of this.plants) field.update(camera, nearLimit);
    for (const field of this.meadow) field.update(camera, grassLimit);
  }

  showForShadow(radius: number): void {
    for (const field of this.plants) field.showForShadow(radius);
  }

  /** Drifting ripples; `seconds` since the scene started. */
  animateWater(seconds: number): void {
    this.materials.water.map?.offset.set(seconds / 60, seconds / 90);
  }

  dispose(): void {
    for (const field of [...this.plants, ...this.meadow]) field.dispose();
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

  private addStructures(): void {
    const { solids, tiles, thatch } = buildVillageStructures();
    for (const chunk of solidChunks([...solids, ...groundSolids()], SOLID_CELL)) {
      this.addMesh(chunk, this.materials.solid, true);
    }
    const tile = roofTile(1, 1, 0.075);
    tile.deleteAttribute('uv');
    this.addInstances(paint(tile, '#ffffff'), tiles);
    this.addInstances(thatchBundle(), thatch);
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
    this.addField(this.plants, near.wood, wood, placements, PLANT_CELL, far.wood);
    if (near.leaf && leaf) this.addField(this.plants, near.leaf, leaf, placements, PLANT_CELL, far.leaf);
  }

  private addField(
    group: ChunkedField[],
    near: BufferGeometry,
    material: Material,
    placements: readonly Placement[],
    cell: number,
    far: BufferGeometry | null = null
  ): void {
    this.keep(near);
    if (far) this.keep(far);
    const castShadow = group === this.plants;
    group.push(new ChunkedField(this.root, { near, far, material, placements, cell, castShadow }));
  }

  private addBanyan(): void {
    const { leaf, wood } = banyan();
    this.addMesh(leaf.translate(BANYAN.x, 0, BANYAN.z), this.materials.leaf, true);
    this.addMesh(wood.translate(BANYAN.x, 0, BANYAN.z), this.materials.bark, true);
  }
}
