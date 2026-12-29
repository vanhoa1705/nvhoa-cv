/** The CV owner as a small figure in áo dài, khăn đóng and glasses. */
import {
  CircleGeometry, GreaterDepth, Group, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, NotEqualStencilFunc,
  ReplaceStencilOp
} from 'three';
import type { BufferGeometry, Material } from 'three';
import { head } from './character-head';
import { HIP, arm, leg, skirtPanel, torso } from './character-robe';
import { SIDES } from './character-shapes';
import { mergeSolid } from './geometry';
import type { Walker } from './movement';

const SCALE = 1.12;
/** Roads lie up to this high, so feet never sink into them. */
const FLOOR = 0.1;
/** Leg swing per metre walked. */
const STRIDE = 2.2;

export class Character {
  readonly group = new Group();
  private readonly body = new Group();
  private readonly legs: Group[];
  private readonly arms: Group[];
  private readonly frontPanel: Group;
  private readonly backPanel: Group;
  private readonly meshes: Mesh<BufferGeometry, Material>[] = [];
  // Drawn after the whole village, so that the glow below compares against the village and not against the figure.
  private readonly solid = new MeshStandardMaterial({
    vertexColors: true, roughness: 0.72, transparent: true, emissive: '#3a2a2c', emissiveIntensity: 0.3
  });
  /** Shows the figure through whatever hides it. The stencil lets each pixel glow once, however many parts overlap. */
  private readonly glow = new MeshBasicMaterial({
    color: '#ffe9b0', transparent: true, opacity: 0.5, depthFunc: GreaterDepth, depthWrite: false, fog: false,
    stencilWrite: true, stencilRef: 1, stencilFunc: NotEqualStencilFunc, stencilZPass: ReplaceStencilOp
  });
  private phase = 0;
  private swing = 0;
  private last: { x: number; z: number } | null = null;

  constructor() {
    this.frontPanel = this.part(skirtPanel(0), 0, HIP);
    this.backPanel = this.part(skirtPanel(Math.PI), 0, HIP);
    this.arms = SIDES.map((side) => this.part(arm(side), side * 0.215, 1.075));
    this.legs = SIDES.map((side) => this.part(leg(), side * 0.13, 0.5));
    this.body.add(this.part([...torso(), ...head()], 0, 0), this.frontPanel, this.backPanel, ...this.arms);
    const shade = new MeshBasicMaterial({ color: '#2c1a08', transparent: true, opacity: 0.35, depthWrite: false });
    const shadow = this.mesh(new CircleGeometry(0.5, 28).rotateX(-Math.PI / 2), shade, 1);
    shadow.position.set(0.1, 0.02, -0.06);
    this.group.add(this.body, ...this.legs, shadow);
    this.group.scale.setScalar(SCALE);
  }

  update(dt: number, walker: Walker, groundY: number): void {
    const step = this.last ? Math.hypot(walker.x - this.last.x, walker.z - this.last.z) : 0;
    const jumped = this.last === null || step > 1;
    this.last = { x: walker.x, z: walker.z };
    if (!jumped) this.phase += step * STRIDE;
    this.swing = MathUtils.damp(this.swing, walker.moving ? 1 : 0, 12, dt);
    const floor = Math.max(FLOOR, groundY);
    const y = jumped ? floor : MathUtils.damp(this.group.position.y, floor, 14, dt);
    this.group.position.set(walker.x, y, walker.z);
    this.group.rotation.y = walker.heading;
    this.pose(Math.sin(this.phase) * this.swing);
  }

  /** True while the legs still swing, also just after the last step. */
  get moving(): boolean {
    return this.swing > 0.01;
  }

  dispose(): void {
    for (const { geometry, material } of this.meshes) {
      geometry.dispose();
      material.dispose();
    }
  }

  /** `stride` runs from -1 to 1: which leg is in front, and how far. */
  private pose(stride: number): void {
    const open = Math.abs(stride);
    this.body.position.y = open * 0.05;
    this.body.rotation.z = stride * 0.025;
    this.legs.forEach((part, i) => {
      part.rotation.x = stride * (i ? -0.6 : 0.6);
    });
    // The arm with the CV swings less.
    this.arms.forEach((part, i) => {
      part.rotation.x = stride * (i ? 0.25 : -0.5);
    });
    // One leg always pushes the front panel out while the other pushes the back one.
    this.frontPanel.rotation.x = open * -0.3;
    this.backPanel.rotation.x = open * 0.3;
  }

  private part(shapes: readonly BufferGeometry[], x: number, y: number): Group {
    const shape = mergeSolid(shapes);
    const part = new Group();
    part.add(this.mesh(shape, this.glow, 1), this.mesh(shape, this.solid, 2));
    part.position.set(x, y, 0);
    return part;
  }

  private mesh(geometry: BufferGeometry, material: Material, order: number): Mesh {
    const mesh = new Mesh(geometry, material);
    mesh.renderOrder = order;
    mesh.receiveShadow = material === this.solid;
    this.meshes.push(mesh);
    return mesh;
  }
}
