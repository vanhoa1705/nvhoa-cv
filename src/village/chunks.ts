/** Repeated shapes, drawn per square of land so that only squares in view, at the detail they need, cost anything. */
import { Color, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three';
import type { BufferGeometry, Material, Object3D } from 'three';
import { mergeSolid } from './geometry';
import type { Placement } from './scatter';

export type Detail = 'near' | 'far' | 'hidden';

/** Extra metres before giving up full detail, so that a square on the border does not flicker. */
const SLACK = 3;
const UP = new Vector3(0, 1, 0);

export function chooseDetail(distance: number, nearLimit: number, current: Detail, farthest: 'far' | 'hidden'): Detail {
  if (nearLimit <= 0) return farthest;
  return distance < (current === 'near' ? nearLimit + SLACK : nearLimit) ? 'near' : farthest;
}

export interface Instance {
  matrix: Matrix4;
  color: string;
}

/** Splits items by the square they stand on; the key is `column,row`. */
function bySquare<T>(items: readonly T[], cell: number, at: (item: T) => { x: number; z: number }): Map<string, T[]> {
  const squares = new Map<string, T[]>();
  for (const item of items) {
    const { x, z } = at(item);
    const key = `${Math.floor(x / cell)},${Math.floor(z / cell)}`;
    const list = squares.get(key);
    if (list) list.push(item);
    else squares.set(key, [item]);
  }
  return squares;
}

function instancedMesh(
  geometry: BufferGeometry,
  material: Material,
  instances: readonly Instance[],
  castShadow: boolean
): InstancedMesh {
  const mesh = new InstancedMesh(geometry, material, instances.length);
  const color = new Color();
  instances.forEach((item, i) => {
    mesh.setMatrixAt(i, item.matrix);
    mesh.setColorAt(i, color.set(item.color));
  });
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  mesh.matrixAutoUpdate = false;
  mesh.computeBoundingSphere();
  return mesh;
}

/** Another shape in the same places; both share one list of places. */
function twin(mesh: InstancedMesh, geometry: BufferGeometry): InstancedMesh {
  const other = new InstancedMesh(geometry, mesh.material, 0);
  other.count = mesh.count;
  other.instanceMatrix = mesh.instanceMatrix;
  other.instanceColor = mesh.instanceColor;
  other.castShadow = mesh.castShadow;
  other.receiveShadow = mesh.receiveShadow;
  other.matrixAutoUpdate = false;
  other.computeBoundingSphere();
  return other;
}

const position = ({ matrix }: Instance) => ({ x: matrix.elements[12], z: matrix.elements[14] });

/** Joins one-off shapes per square, so that a whole square costs a single draw. */
export function solidChunks(solids: readonly BufferGeometry[], cell: number): BufferGeometry[] {
  const firstCorner = (g: BufferGeometry) => {
    const p = g.getAttribute('position');
    return { x: p.getX(0), z: p.getZ(0) };
  };
  return [...bySquare(solids, cell, firstCorner).values()].map(mergeSolid);
}

/** Shapes that always show at full detail, such as roof tiles. */
export function instancedChunks(
  geometry: BufferGeometry,
  material: Material,
  instances: readonly Instance[],
  cell: number,
  castShadow: boolean
): InstancedMesh[] {
  return [...bySquare(instances, cell, position).values()].map((list) =>
    instancedMesh(geometry, material, list, castShadow)
  );
}

export function placementInstance({ x, z, scale, turn, tint }: Placement): Instance {
  const matrix = new Matrix4().compose(
    new Vector3(x, 0, z),
    new Quaternion().setFromAxisAngle(UP, turn),
    new Vector3(scale, scale, scale)
  );
  return { matrix, color: tint };
}

export interface FieldSpec {
  near: BufferGeometry;
  /** Lighter shape for the distance; without one, distant squares are hidden. */
  far: BufferGeometry | null;
  material: Material;
  instances: readonly Instance[];
  cell: number;
  castShadow: boolean;
}

interface Chunk {
  x: number;
  z: number;
  detail: Detail;
  near: InstancedMesh;
  far: InstancedMesh | null;
}

export class ChunkedField {
  private readonly chunks: Chunk[] = [];

  constructor(
    private readonly parent: Object3D,
    { near, far, material, instances, cell, castShadow }: FieldSpec
  ) {
    for (const [key, list] of bySquare(instances, cell, position)) {
      const [column, row] = key.split(',').map(Number);
      const mesh = instancedMesh(near, material, list, castShadow);
      const chunk: Chunk = {
        x: (column + 0.5) * cell,
        z: (row + 0.5) * cell,
        detail: 'near',
        near: mesh,
        far: far && twin(mesh, far)
      };
      parent.add(chunk.near);
      if (chunk.far) parent.add(chunk.far);
      this.chunks.push(chunk);
      this.show(chunk, far ? 'far' : 'hidden');
    }
  }

  update(camera: Vector3, nearLimit: number): void {
    for (const chunk of this.chunks) {
      const distance = Math.hypot(chunk.x - camera.x, camera.y, chunk.z - camera.z);
      const detail = chooseDetail(distance, nearLimit, chunk.detail, chunk.far ? 'far' : 'hidden');
      if (detail !== chunk.detail) this.show(chunk, detail);
    }
  }

  /** Full detail within `radius` of the village centre, for the one time the shadows are drawn. */
  showForShadow(radius: number): void {
    for (const chunk of this.chunks) {
      const close = Math.hypot(chunk.x, chunk.z) < radius;
      this.show(chunk, close ? 'near' : chunk.far ? 'far' : 'hidden');
    }
  }

  /** Geometry and material belong to the caller. */
  dispose(): void {
    for (const { near, far } of this.chunks) {
      for (const mesh of far ? [near, far] : [near]) {
        this.parent.remove(mesh);
        mesh.dispose();
      }
    }
    this.chunks.length = 0;
  }

  private show(chunk: Chunk, detail: Detail): void {
    chunk.detail = detail;
    chunk.near.visible = detail === 'near';
    if (chunk.far) chunk.far.visible = detail === 'far';
  }
}
