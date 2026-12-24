/** Flat surfaces (grass, roads, yard, water, fields) and the low things that border them. */
import { BufferGeometry, CircleGeometry, Float32BufferAttribute, PlaneGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { STONE_BLOCKS } from './builder';
import { ball, block, limb, paint } from './geometry';
import { CANAL, PADDIES, POND, ROADS, YARD } from './layout';
import type { Road } from './layout';
import { randomFrom } from './random';
import { roadLine } from './roads';

export type Surface = 'dirt' | 'stone' | 'brick' | 'water' | 'paddy';

/** Texture coordinates follow the ground, so that neighbouring pieces line up. */
function mapToGround(g: BufferGeometry, density: number): BufferGeometry {
  const p = g.getAttribute('position');
  const uv: number[] = [];
  for (let i = 0; i < p.count; i++) uv.push(p.getX(i) * density, p.getZ(i) * density);
  return g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
}

function flat(width: number, depth: number, x: number, y: number, z: number): BufferGeometry {
  return new PlaneGeometry(width, depth).rotateX(-Math.PI / 2).translate(x, y, z);
}

function roadRibbon(road: Road, y: number): BufferGeometry {
  const line = roadLine(road);
  const position: number[] = [];
  const normal: number[] = [];
  const index: number[] = [];
  line.forEach(({ x, z, dx, dz }, i) => {
    const half = road.width / 2 + (road.surface === 'dirt' ? 0.12 * Math.sin(i * 0.5) : 0);
    position.push(x + dz * half, y, z - dx * half, x - dz * half, y, z + dx * half);
    normal.push(0, 1, 0, 0, 1, 0);
    if (i === line.length - 1) return;
    const a = i * 2;
    index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new Float32BufferAttribute(normal, 3));
  g.setIndex(index);
  return g;
}

/** Every surface above the grass, one shape per material. */
export function groundSurfaces(): Record<Surface, BufferGeometry> {
  // Each road lies a few millimetres above the previous one, otherwise crossings flicker.
  const ribbons = ROADS.map((road, i) => ({ surface: road.surface, g: roadRibbon(road, 0.034 + i * 0.004) }));
  const roads = (surface: Road['surface']) => mergeGeometries(ribbons.filter((r) => r.surface === surface).map((r) => r.g));
  const fields = PADDIES.map((p) => ({ ripe: p.ripe, g: flat(p.width, p.depth, p.x, 0.07, p.z) }));
  const pond = new CircleGeometry(POND.radius - 0.1, 48, Math.PI, Math.PI).rotateX(-Math.PI / 2);
  const flooded = fields.filter((f) => !f.ripe).map((f) => f.g);
  const canal = flat(200, CANAL.halfWidth * 2, 0, 0.05, CANAL.z);
  return {
    dirt: mapToGround(roads('dirt'), 1),
    stone: mapToGround(roads('stone'), 0.24),
    brick: mapToGround(flat(YARD.width, YARD.depth, YARD.x, 0.075, YARD.z), 0.3),
    water: mapToGround(mergeGeometries([pond.translate(POND.x, 0.06, POND.z), canal, ...flooded]), 0.14),
    paddy: mapToGround(mergeGeometries(fields.filter((f) => f.ripe).map((f) => f.g)), 1)
  };
}

function pondRim(): BufferGeometry[] {
  const stone = (i: number) => STONE_BLOCKS[i % 3];
  const arc = Array.from({ length: 27 }, (_, i) => {
    const angle = (i / 26) * Math.PI;
    const x = POND.x + Math.cos(angle) * POND.radius;
    const z = POND.z + Math.sin(angle) * POND.radius;
    return block(0.72, 0.42, 0.42, stone(i), [x, 0.21, z], { ry: Math.PI / 2 - angle });
  });
  const front = Array.from({ length: 17 }, (_, i) =>
    block(0.7, 0.42, 0.42, stone(i), [POND.x - 5.8 + i * 0.725, 0.21, POND.z])
  );
  return [...arc, ...front];
}

function lotus(): BufferGeometry[] {
  const rand = randomFrom(12);
  const greens = ['#5b8f45', '#6fa250', '#4c7f40'];
  const parts: BufferGeometry[] = [];
  for (let i = 0; i < 46; i++) {
    const angle = rand(0.15, 3);
    const reach = Math.sqrt(rand(0.02, 0.85)) * 5.9;
    const x = POND.x + Math.cos(angle) * reach;
    const z = POND.z + 0.3 + Math.sin(angle) * reach * 0.92;
    const pad = new CircleGeometry(rand(0.28, 0.55), 14, rand(0, 6), 5.9);
    pad.rotateX(-Math.PI / 2 + rand(-0.15, 0.15)).translate(x, rand(0.14, 0.4), z);
    parts.push(paint(pad, greens[i % 3]));
    if (i % 4) continue;
    const fx = x + 0.3;
    parts.push(limb([fx, 0, z], [fx, 0.75, z], 0.02, 0.02, { sides: 5, segments: 1 }, '#6b8f45'));
    for (let petal = 0; petal < 12; petal++) {
      const outer = petal < 7;
      const g = ball(0.13, outer ? '#ef9ab8' : '#f8c6d6').scale(0.55, 1.5, 0.22).translate(0, 0.17, 0);
      parts.push(g.rotateX(outer ? 0.95 : 0.4).rotateY(petal * (outer ? 0.9 : 1.25)).translate(fx, 0.75, z));
    }
    parts.push(ball(0.07, '#f2cf4a').translate(fx, 0.88, z));
  }
  return parts;
}

function paddyBanks(): BufferGeometry[] {
  const soil = '#8d6a40';
  const style = { round: 0.12 };
  return PADDIES.flatMap(({ x, z, width, depth }) =>
    [-1, 1].flatMap((side) => [
      block(width + 0.8, 0.28, 0.5, soil, [x, 0.14, z + (side * depth) / 2], style),
      block(0.5, 0.28, depth, soil, [x + (side * width) / 2, 0.14, z], style)
    ])
  );
}

export const groundSolids = (): BufferGeometry[] => [...pondRim(), ...lotus(), ...paddyBanks()];

/** The land under everything, far past the edge of the fog. */
export const land = (): BufferGeometry => flat(520, 520, 0, 0, 0);
