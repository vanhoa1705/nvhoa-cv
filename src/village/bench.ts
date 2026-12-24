/** Measures the scene on the visitor's machine; open the page with `?bench`. */
import { LEVELS } from './quality';
import type { Vec2 } from './layout';
import type { VillageScene } from './village-scene';

type View = { name: string; from: Vec2 & { y: number }; to: Vec2 & { y: number } };

const VIEWS: readonly View[] = [
  { name: 'overview', from: { x: -6, y: 52, z: 86 }, to: { x: -6, y: 3, z: 0 } },
  { name: 'follow', from: { x: -7, y: 12.5, z: 31 }, to: { x: -10, y: 1.4, z: 14 } },
  { name: 'towers', from: { x: 24, y: 15, z: 10 }, to: { x: 9, y: 5.5, z: -22 } }
];
const FRAMES = 25;

/** One line with milliseconds, triangles and draw calls for every level and view. */
export async function runBench(scene: VillageScene): Promise<string> {
  const results: string[] = [];
  for (const level of LEVELS) {
    for (const { name, from, to } of VIEWS) {
      const { ms, triangles, calls } = scene.measure(level, from, to, FRAMES);
      results.push(`${level}/${name}: ${ms.toFixed(1)} ms, ${(triangles / 1e6).toFixed(2)}M triangles, ${calls} calls`);
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  }
  const line = `BENCH ${results.join(' | ')}`;
  console.log(line);
  return line;
}
