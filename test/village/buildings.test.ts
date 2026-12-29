import { Box3, Matrix4, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { emptyStructure } from '../../src/village/builder';
import { buildSite, structureSteps } from '../../src/village/landmarks';
import type { Structure } from '../../src/village/builder';
import { SITES } from '../../src/village/layout';
import { triangles } from './helpers';

function bounds(structure: Structure): Box3 {
  const box = new Box3();
  for (const g of structure.solids) {
    g.computeBoundingBox();
    box.union(g.boundingBox!);
  }
  for (const tile of [...structure.tiles, ...structure.thatch]) {
    box.expandByPoint(new Vector3().setFromMatrixPosition(tile.matrix));
  }
  return box;
}

function buildVillageStructures() {
  const out = emptyStructure();
  for (const run of structureSteps(out)) run();
  return out;
}
const village = buildVillageStructures();
const solidTriangles = village.solids.reduce((sum, g) => sum + triangles(g), 0);

describe('landmarks', () => {
  it.each(SITES)('$id stands on the ground and inside its plot', (site) => {
    const box = bounds(buildSite(site.id));
    expect(box.min.y).toBeGreaterThanOrEqual(-0.05);
    expect(box.min.y).toBeLessThan(0.1);
    expect(Math.max(-box.min.x, box.max.x)).toBeLessThan(site.halfWidth + 3.5);
    expect(-box.min.z).toBeLessThan(site.halfDepth + 3.5);
    expect(box.max.z).toBeLessThan(12);
  });

  it.each(SITES)('$id fits under its name sign', (site) => {
    const height = bounds(buildSite(site.id)).max.y;
    expect(height).toBeLessThan(site.labelHeight + 0.5);
    expect(height).toBeGreaterThan(site.labelHeight - 4);
  });

  it('keeps the four company towers close in height', () => {
    const heights = ['unibiz', 'goldeneye', 'flynk', 'relia'].map((id) => bounds(buildSite(id)).max.y);
    expect(Math.max(...heights) / Math.min(...heights)).toBeLessThanOrEqual(1.25);
  });

  it('covers the roofs with individual tiles', () => {
    expect(village.tiles.length).toBeGreaterThan(9000);
    expect(village.tiles.length).toBeLessThan(14000);
    expect(village.thatch.length).toBeGreaterThan(1000);
  });

  it('stays inside the triangle budget', () => {
    expect(solidTriangles).toBeLessThan(300000);
  });

  it('builds the same village every time', () => {
    const again = buildVillageStructures();
    expect(again.tiles.length).toBe(village.tiles.length);
    expect(again.tiles[0].matrix.equals(village.tiles[0].matrix)).toBe(true);
    expect(again.tiles.map((t) => t.color)).toEqual(village.tiles.map((t) => t.color));
  });

  it('gives every tile a finite position', () => {
    const broken = [...village.tiles, ...village.thatch].filter((t: { matrix: Matrix4 }) =>
      t.matrix.elements.some((n) => !Number.isFinite(n))
    );
    expect(broken).toHaveLength(0);
  });
});
