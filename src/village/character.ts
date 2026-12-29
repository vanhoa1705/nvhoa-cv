/** The CV owner as a small figure in áo dài and turban. */
import {
  CircleGeometry, GreaterDepth, Group, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, SphereGeometry, TorusGeometry
} from 'three';
import type { BufferGeometry } from 'three';
import { block, ball, lathe, limb, mergeSolid, paint } from './geometry';
import type { Walker } from './movement';

const TUNIC = '#27507a';
const SKIN = '#f3c9a0';
const HAIR = '#1a1412';
const CLOTH = '#1a2430';
const LINEN = '#f4f0e6';
const SIDES = [-1, 1] as const;
const SCALE = 1.12;
/** Roads lie up to this high, so feet never sink into them. */
const FLOOR = 0.1;
/** Leg swing per metre walked. */
const STRIDE = 2.2;

function tunic(): BufferGeometry[] {
  const robe = lathe([[0.46, 0.32], [0.4, 0.6], [0.29, 0.95], [0.26, 1.12], [0.12, 1.2]], 22).scale(1, 1, 0.82);
  const parts = [
    paint(robe, TUNIC, (_x, y) => 0.8 + y * 0.25),
    block(0.03, 0.8, 0.02, '#3f6c9a', [0.1, 0.76, 0.345], { rx: -0.16 }),
    lathe([[0.13, 1.14], [0.15, 1.24], [0.11, 1.25]], 14, LINEN)
  ];
  for (let i = 0; i < 4; i++) parts.push(ball(0.025, '#f0c860').translate(0.12, 1.06 - i * 0.11, 0.24 + i * 0.026));
  for (const side of SIDES) {
    parts.push(limb([side * 0.25, 1.08, 0], [side * 0.45, 0.72, 0.1], 0.1, 0.14, { sides: 12, segments: 3 }, TUNIC));
    parts.push(ball(0.08, SKIN).translate(side * 0.46, 0.66, 0.11));
  }
  // A rolled-up paper: the CV.
  parts.push(limb([0.36, 0.7, 0.16], [0.56, 0.74, 0.16], 0.05, 0.05, { sides: 10, segments: 1 }, '#f1dfb8'));
  return parts;
}

function head(): BufferGeometry[] {
  const parts = [
    paint(new SphereGeometry(0.4, 28, 22).scale(1, 0.95, 0.95), SKIN).translate(0, 1.58, 0),
    paint(new SphereGeometry(0.42, 24, 16, 0, Math.PI * 2, 0, 1.75), HAIR).rotateX(-0.45).translate(0, 1.6, -0.03),
    ball(0.33, CLOTH).scale(1, 0.32, 1).translate(0, 1.9, -0.02),
    block(0.1, 0.02, 0.02, '#b5583f', [0, 1.43, 0.365])
  ];
  for (let i = 0; i < 4; i++) {
    const fold = new TorusGeometry(0.36 - i * 0.015, 0.065, 9, 30).rotateX(Math.PI / 2 + 0.12 - i * 0.05);
    parts.push(paint(fold, i % 2 ? '#23303e' : CLOTH).translate(0, 1.76 + i * 0.065, -0.02));
  }
  for (const side of SIDES) {
    parts.push(
      ball(0.05, '#20140e').scale(0.85, 1.25, 0.5).translate(side * 0.14, 1.57, 0.365),
      ball(0.016, '#ffffff').translate(side * 0.14 + 0.015, 1.6, 0.395),
      ball(0.055, '#f0a58c').scale(1.2, 0.7, 0.4).translate(side * 0.23, 1.47, 0.32),
      ball(0.08, SKIN).scale(0.5, 1, 0.8).translate(side * 0.4, 1.57, 0),
      block(0.11, 0.022, 0.02, HAIR, [side * 0.14, 1.68, 0.365])
    );
  }
  return parts;
}

/** Hangs from the hip, so that turning it swings the foot. */
const leg = () => [block(0.17, 0.4, 0.18, LINEN, [0, -0.16, 0]), block(0.19, 0.1, 0.3, '#2a211c', [0, -0.37, 0.05])];

export class Character {
  readonly group = new Group();
  private readonly body = new Group();
  private readonly legs: Mesh[];
  private readonly meshes: Mesh[] = [];
  private phase = 0;
  private swing = 0;
  private last: { x: number; z: number } | null = null;

  constructor() {
    // Drawn after the whole village, so that the glow below compares against the village and not against the figure.
    const solid = new MeshStandardMaterial({ vertexColors: true, roughness: 0.8, transparent: true });
    const glow = new MeshBasicMaterial({
      color: '#ffe9b0', transparent: true, opacity: 0.45, depthFunc: GreaterDepth, depthWrite: false, fog: false
    });
    const shade = new MeshBasicMaterial({ color: '#2c1a08', transparent: true, opacity: 0.35, depthWrite: false });
    const figure = mergeSolid([...tunic(), ...head()]);
    this.body.add(this.mesh(figure, glow, 1), this.mesh(figure, solid, 2));
    this.legs = SIDES.map((side) => {
      const mesh = this.mesh(mergeSolid(leg()), solid, 2);
      mesh.position.set(side * 0.14, 0.42, 0);
      return mesh;
    });
    const shadow = this.mesh(new CircleGeometry(0.55, 24).rotateX(-Math.PI / 2), shade, 1);
    shadow.position.set(0.15, 0.02, -0.1);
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
    this.body.position.y = Math.abs(Math.sin(this.phase)) * 0.05 * this.swing;
    this.legs.forEach((mesh, i) => {
      mesh.rotation.x = Math.sin(this.phase + i * Math.PI) * 0.6 * this.swing;
    });
  }

  /** True while the legs still swing, also just after the last step. */
  get moving(): boolean {
    return this.swing > 0.01;
  }

  dispose(): void {
    for (const { geometry, material } of this.meshes) {
      geometry.dispose();
      for (const m of [material].flat()) m.dispose();
    }
  }

  private mesh(geometry: BufferGeometry, material: MeshStandardMaterial | MeshBasicMaterial, order: number): Mesh {
    const mesh = new Mesh(geometry, material);
    mesh.renderOrder = order;
    mesh.receiveShadow = material instanceof MeshStandardMaterial;
    this.meshes.push(mesh);
    return mesh;
  }
}
