import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { buildSite } from '../../src/village/landmarks';
import { SITES } from '../../src/village/layout';
import { hitSize } from '../../src/village/picker';

describe('hitSize', () => {
  it.each(SITES)('covers the walls and the whole roof of $id', (site) => {
    const { width, height, depth } = hitSize(site);
    const { solids, tiles } = buildSite(site.id);
    const points = tiles.map((tile) => new Vector3().setFromMatrixPosition(tile.matrix));
    for (const { attributes } of solids) {
      for (let i = 0; i < attributes.position.count; i++) points.push(new Vector3().fromBufferAttribute(attributes.position, i));
    }
    // Below the roof stand things that belong to the yard, such as urns and benches.
    const missed = points.filter(
      ({ x, y, z }) => y > 3 && (Math.abs(x) > width / 2 || Math.abs(z) > depth / 2 || y > height)
    );
    expect(missed).toEqual([]);
  });
});
