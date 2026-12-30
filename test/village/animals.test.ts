import { MeshBasicMaterial, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { AnimalFigure } from '../../src/village/animal-rig';
import { BUFFALO_HOMES, CAT_HOMES, DOG_HOMES, HEN_YARDS, settle } from '../../src/village/animals';
import { buffaloModel } from '../../src/village/buffalo';
import { catModel } from '../../src/village/cat';
import { Clay, lines } from '../../src/village/clay';
import { dogModel } from '../../src/village/dog';
import { henModel } from '../../src/village/hen';
import { NATURE } from '../../src/village/herd';
import { CANAL, PADDIES, STATIC_OBSTACLES } from '../../src/village/layout';
import { gapTo } from '../../src/village/navigation';
import { emptyScatter, plantObstacles, scatterSteps } from '../../src/village/scatter';
import { triangles } from './helpers';

const clay = new Clay().egg([0, 0, 0], [0.5, 0.4, 0.6], '#ffffff', 0.1).bone([0, 0, 0.4], [0, 0.3, 1], 0.2, 0.1, '#ffffff', 0.1);
const net = lines([-1.3, 0.1], [1.3, 0]);
const skin = clay.skin([net, net, net]);

describe('clay', () => {
  it('has a closed skin: every edge joins two triangles that run opposite ways', () => {
    const index = [...skin.index!.array];
    const edges = new Set<string>();
    for (let i = 0; i < index.length; i += 3) {
      for (let k = 0; k < 3; k++) edges.add(`${index[i + k]}-${index[i + ((k + 1) % 3)]}`);
    }
    expect(edges.size).toBe(index.length);
    for (const edge of edges) expect(edges.has(edge.split('-').reverse().join('-'))).toBe(true);
  });

  it('turns the triangles outwards and lays them on the surface', () => {
    const at = skin.getAttribute('position');
    const [a, b, c] = [0, 1, 2].map((k) => new Vector3().fromBufferAttribute(at, skin.index!.getX(k)));
    const face = b.clone().sub(a).cross(c.clone().sub(a));
    expect(face.dot(clay.normal(a))).toBeGreaterThan(0);
    for (let i = 0; i < at.count; i++) expect(Math.abs(clay.distance(at.getX(i), at.getY(i), at.getZ(i)))).toBeLessThan(0.002);
  });
});

/** Lowest and highest point of the bent skin. */
function heights(figure: AnimalFigure): [number, number] {
  const at = new Vector3();
  let [low, high] = [Infinity, -Infinity];
  for (let i = 0; i < figure.mesh.geometry.getAttribute('position').count; i++) {
    figure.mesh.getVertexPosition(i, at);
    low = Math.min(low, at.y);
    high = Math.max(high, at.y);
  }
  return [low, high];
}

describe('animal figures', () => {
  const models = { buffalo: buffaloModel(), hen: henModel('white'), rooster: henModel('red'), dog: dogModel('brindle'), cat: catModel('tabby') };
  const at = new Vector3();

  it.each([['buffalo', 1.8, 9500], ['hen', 0.65, 3300], ['rooster', 0.72, 3300], ['dog', 0.8, 7800], ['cat', 0.6, 7800]] as const)(
    '%s stays light, and on the ground in every pose',
    (name, tallest, budget) => {
      const { shape } = models[name];
      expect(triangles(shape)).toBeLessThan(budget);
      for (const key of ['position', 'color']) expect([...shape.getAttribute(key).array].every(Number.isFinite)).toBe(true);
      const figure = new AnimalFigure(models[name], new MeshBasicMaterial());
      for (const [gait, eat] of [[0, 0], [1, 0], [0, 1]]) {
        for (let i = 0; i < 8; i++) {
          figure.place(at, 0, { phase: i * 0.8, gait, eat, time: i * 0.7 });
          const [low, high] = heights(figure);
          expect(low).toBeGreaterThan(-0.09 * tallest);
          expect(low).toBeLessThan(0.05 * tallest);
          expect(high).toBeLessThan(tallest);
        }
      }
    }
  );

  it.each(['buffalo', 'hen'] as const)('%s brings its head to the ground to eat', (name) => {
    const { shape } = models[name];
    const position = shape.getAttribute('position');
    // The foremost point is the nose or the beak.
    let nose = 0;
    for (let i = 0; i < position.count; i++) if (position.getZ(i) > position.getZ(nose)) nose = i;
    const figure = new AnimalFigure(models[name], new MeshBasicMaterial());
    let lowest = Infinity;
    for (let i = 0; i < 60; i++) {
      figure.place(at, 0, { phase: 0, gait: 0, eat: 1, time: i * 0.1 });
      lowest = Math.min(lowest, figure.mesh.getVertexPosition(nose, new Vector3()).y);
    }
    expect(lowest).toBeLessThan(name === 'hen' ? 0.06 : 0.3);
    expect(lowest).toBeGreaterThan(-0.02);
  });

  it('shares every point out completely', () => {
    for (const { shape } of Object.values(models)) {
      const shares = shape.getAttribute('skinWeight');
      for (let i = 0; i < shares.count; i++) {
        expect(shares.getX(i) + shares.getY(i) + shares.getZ(i) + shares.getW(i)).toBeCloseTo(1, 4);
      }
    }
  });
});

describe('herd', () => {
  const scatter = emptyScatter();
  for (const run of scatterSteps(scatter)) run();
  const plants = plantObstacles(scatter);
  const far = { x: 0, z: 200 };
  const isField = (o: { x: number; z: number }) => PADDIES.some((p) => p.x === o.x && p.z === o.z);
  const obstacles = [...STATIC_OBSTACLES.filter((o) => !isField(o)), ...plants];

  it('keeps buffaloes outside the village and everybody else inside its wall', () => {
    for (const home of BUFFALO_HOMES) expect(home.z - home.halfDepth).toBeGreaterThan(CANAL.z + CANAL.halfWidth);
    for (const { home } of [...HEN_YARDS, ...DOG_HOMES, ...CAT_HOMES]) expect(home.z + home.halfDepth).toBeLessThan(31);
  });

  it('walks everybody around for ten minutes without touching walls, trees or each other', () => {
    const herd = settle(plants);
    const start = herd.beasts.map(({ x, z }) => ({ x, z }));
    const travelled = herd.beasts.map(() => 0);
    let spare = Infinity;
    for (let i = 0; i < 6000; i++) {
      herd.step(0.1, far);
      herd.beasts.forEach((beast, k) => {
        travelled[k] = Math.max(travelled[k], Math.hypot(beast.x - start[k].x, beast.z - start[k].z));
      });
      if (i % 20) continue;
      for (const a of herd.beasts) {
        const room = NATURE[a.kind].radius - 0.05;
        const gaps = obstacles.map((o) => gapTo(o, a));
        for (const b of herd.beasts) if (a !== b) gaps.push(Math.hypot(a.x - b.x, a.z - b.z));
        spare = Math.min(spare, Math.min(...gaps) - room);
      }
    }
    expect(spare).toBeGreaterThan(0);
    for (const way of travelled) expect(way).toBeGreaterThan(1);
  });

  it('makes hens run from the visitor', () => {
    const herd = settle(plants);
    const hen = herd.beasts.find(({ kind }) => kind === 'hen')!;
    const visitor = { x: hen.x + 0.8, z: hen.z };
    for (let i = 0; i < 40; i++) herd.step(0.05, visitor);
    expect(Math.hypot(hen.x - visitor.x, hen.z - visitor.z)).toBeGreaterThan(1.3);
  });

  it('moves the same way on every visit', () => {
    const [a, b] = [settle(plants), settle(plants)];
    for (let i = 0; i < 600; i++) for (const herd of [a, b]) herd.step(0.05, far);
    expect(a.beasts).toEqual(b.beasts);
  });
});
