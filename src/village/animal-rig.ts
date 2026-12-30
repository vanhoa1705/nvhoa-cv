/** Joints for animals: one skin that bends at neck, legs and tail. */
import { Bone, BufferGeometry, Float32BufferAttribute, Skeleton, SkinnedMesh, Sphere, Uint16BufferAttribute, Vector3 } from 'three';
import type { Material } from 'three';
import type { Point } from './geometry';

export interface Joint {
  /** Where it sits while the animal stands as modelled. */
  at: Point;
  /** Number of the joint that carries it; none for those fixed to the animal itself. */
  parent?: number;
}
/** Which joints move a point, and how much; the shares add up to 1, at most four of them. */
export type Pull = readonly (readonly [joint: number, share: number])[];

/** What an animal does right now. */
export interface Mood {
  /** Where the legs are in their round, in radians. */
  phase: number;
  /** 0 standing, 1 walking. */
  gait: number;
  /** 0 head up, 1 eating; for dogs and cats 1 is sitting. */
  eat: number;
  /** Seconds, different for every animal. */
  time: number;
}

export interface AnimalModel {
  shape: BufferGeometry;
  joints: readonly Joint[];
  /** Bends the joints; they are all straight when it is called. */
  pose(joints: readonly Bone[], mood: Mood): void;
  /** Radians the legs move on per metre. */
  steps: number;
}

/** Fixes a shape to joints: to one of them, or to several with shares that depend on the place. */
export function pin(shape: BufferGeometry, pull: number | ((x: number, y: number, z: number) => Pull)): BufferGeometry {
  const position = shape.getAttribute('position');
  const joints: number[] = [];
  const shares: number[] = [];
  for (let i = 0; i < position.count; i++) {
    const list: Pull = typeof pull === 'number' ? [[pull, 1]] : pull(position.getX(i), position.getY(i), position.getZ(i));
    for (let k = 0; k < 4; k++) {
      joints.push(list[k]?.[0] ?? 0);
      shares.push(list[k]?.[1] ?? 0);
    }
  }
  shape.setAttribute('skinIndex', new Uint16BufferAttribute(joints, 4));
  shape.setAttribute('skinWeight', new Float32BufferAttribute(shares, 4));
  return shape;
}

export class AnimalFigure {
  readonly mesh: SkinnedMesh;
  private readonly bones: Bone[];
  private readonly places: Vector3[];

  constructor(
    private readonly model: AnimalModel,
    material: Material
  ) {
    const { shape, joints } = model;
    this.mesh = new SkinnedMesh(shape, material);
    this.bones = joints.map(() => new Bone());
    joints.forEach(({ at, parent }, i) => {
      const from = parent === undefined ? [0, 0, 0] : joints[parent].at;
      this.bones[i].position.set(at[0] - from[0], at[1] - from[1], at[2] - from[2]);
      (parent === undefined ? this.mesh : this.bones[parent]).add(this.bones[i]);
    });
    this.places = this.bones.map(({ position }) => position.clone());
    this.mesh.updateMatrixWorld(true);
    this.mesh.bind(new Skeleton(this.bones));
    // Bent joints reach a little further than the shape at rest. Measuring every pose would cost more than it saves.
    shape.computeBoundingSphere();
    const { center, radius } = shape.boundingSphere!;
    this.mesh.boundingSphere = new Sphere(center.clone(), radius * 1.25);
    this.mesh.receiveShadow = true;
  }

  place(at: Vector3, heading: number, mood: Mood): void {
    this.mesh.position.copy(at);
    this.mesh.rotation.y = heading;
    this.bones.forEach((bone, i) => {
      bone.position.copy(this.places[i]);
      bone.rotation.set(0, 0, 0);
    });
    this.model.pose(this.bones, mood);
    this.mesh.updateMatrixWorld();
  }

  dispose(): void {
    this.mesh.skeleton.dispose();
  }
}
