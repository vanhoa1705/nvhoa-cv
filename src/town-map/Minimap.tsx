import { useEffect, useRef } from 'react';
import type { CVArea } from '../cv-types';
import { CANAL, HUTS, PADDIES, POND, ROADS, SITES, YARD, siteById } from '../village/layout';
import type { VillageScene } from '../village/village-scene';
import { MAP_VIEW, arrowTransform, linePoints, onMap, routePoints, turned } from './map-view';

interface MinimapProps {
  scene: VillageScene;
  areas: readonly CVArea[];
  onWalkTo(id: string): void;
}

const { x: LEFT, z: TOP, width: WIDTH, depth: DEPTH } = MAP_VIEW;

/** The village as it never changes: ground, water, roads and houses. */
function Ground({ areas }: Pick<MinimapProps, 'areas'>) {
  return (
    <>
      {PADDIES.map(({ x, z, width, depth, ripe }) => (
        <rect
          key={`${x},${z}`}
          className={ripe ? 'map-paddy ripe' : 'map-paddy'}
          x={x - width / 2}
          y={z - depth / 2}
          width={width}
          height={depth}
        />
      ))}
      <rect className="map-water" x={LEFT} y={CANAL.z - CANAL.halfWidth} width={WIDTH} height={CANAL.halfWidth * 2} />
      <rect
        className="map-stone"
        x={YARD.x - YARD.width / 2}
        y={YARD.z - YARD.depth / 2}
        width={YARD.width}
        height={YARD.depth}
      />
      {ROADS.map(({ points, width, surface }) => (
        <polyline key={linePoints(points)} className={`map-road ${surface}`} points={linePoints(points)} strokeWidth={width} />
      ))}
      <path
        className="map-water"
        d={`M${POND.x - POND.radius} ${POND.z}a${POND.radius} ${POND.radius} 0 0 0 ${POND.radius * 2} 0z`}
      />
      {[...HUTS, ...SITES].map((place) => (
        <rect
          key={place.id}
          className="map-house"
          transform={turned(place, place.facing)}
          x={-place.halfWidth}
          y={-place.halfDepth}
          width={place.halfWidth * 2}
          height={place.halfDepth * 2}
          style={{ fill: areas.find((area) => area.id === place.id)?.accent }}
        />
      ))}
    </>
  );
}

/** A small map of the whole village: where the visitor is, the way ahead, and landmarks to walk to. */
export default function Minimap({ scene, areas, onWalkTo }: MinimapProps) {
  const arrow = useRef<SVGPathElement>(null);
  const routes = useRef<SVGGElement>(null);

  // Written straight to the page, because the visitor moves in every frame.
  useEffect(() => {
    let frame = 0;
    let shown = '';
    let place = '';
    const update = () => {
      frame = requestAnimationFrame(update);
      const { walker } = scene;
      if (!walker) return;
      const now = arrowTransform(walker);
      if (now !== place) arrow.current?.setAttribute('transform', now);
      place = now;
      const route = routePoints(walker);
      if (route === shown) return;
      shown = route;
      for (const line of routes.current?.children ?? []) line.setAttribute('points', route);
    };
    update();
    return () => cancelAnimationFrame(frame);
  }, [scene]);

  return (
    <section className="card minimap" aria-label="Village map">
      <svg viewBox={`${LEFT} ${TOP} ${WIDTH} ${DEPTH}`} aria-hidden="true">
        <Ground areas={areas} />
        <g ref={routes}>
          <polyline className="map-route-edge" />
          <polyline className="map-route" />
        </g>
        <path ref={arrow} className="map-visitor" d="M0 3.4L2.5 -2.4L0 -1.2L-2.5 -2.4Z" />
      </svg>
      {areas.map(({ id, label }) => {
        const { x, z, halfDepth } = siteById(id);
        const { left, top } = onMap({ x, z: z + halfDepth });
        return (
          <button
            key={id}
            type="button"
            className="map-spot"
            style={{ left: `${left}%`, top: `${top}%`, paddingBottom: `${((halfDepth * 2) / WIDTH) * 100}%` }}
            title={`Walk to ${label}`}
            aria-label={`Walk to ${label}`}
            onClick={() => onWalkTo(id)}
          >
            {label.split(' ')[0]}
          </button>
        );
      })}
    </section>
  );
}
