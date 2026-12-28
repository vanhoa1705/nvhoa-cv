/** Turns village positions into what the small map draws. North (-Z) is at the top, one map unit is one metre. */
import type { Vec2 } from '../village/layout';
import type { Walker } from '../village/movement';

/** The part of the village on the map, with room above the towers for their names. */
export const MAP_VIEW = { x: -42, z: -38, width: 84, depth: 86 };

const percent = (part: number, whole: number) => (part / whole) * 100;

export const onMap = ({ x, z }: Vec2) => ({
  left: percent(x - MAP_VIEW.x, MAP_VIEW.width),
  top: percent(z - MAP_VIEW.z, MAP_VIEW.depth)
});

const round = (n: number) => Math.round(n * 100) / 100 || 0;

export const linePoints = (points: readonly Vec2[]) => points.map(({ x, z }) => `${round(x)},${round(z)}`).join(' ');

/** SVG turns clockwise, headings turn the other way. */
export const turned = ({ x, z }: Vec2, angle: number) =>
  `translate(${round(x)} ${round(z)}) rotate(${round((-angle * 180) / Math.PI)})`;

export const arrowTransform = (walker: Walker) => turned(walker, walker.heading);

/** The way still ahead of the visitor; empty while they stand or steer by hand. */
export const routePoints = (walker: Walker) => (walker.path.length > 0 ? linePoints([walker, ...walker.path]) : '');
