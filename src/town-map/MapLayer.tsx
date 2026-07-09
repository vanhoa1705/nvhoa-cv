import React from 'react';
import type { CVArea } from '../cv-types';
import type { MapBox, MapPoint } from '../town-map-layout';

const e: typeof React.createElement = React.createElement;

interface MapLayerProps {
  stageRef: React.RefObject<HTMLDivElement | null>;
  zones: Array<CVArea & { map: { box: MapBox; sign: MapPoint; anchor: MapPoint } }>;
  activeAreaId: string | null;
  visited: Set<string>;
  playerPosition: { x: number; y: number };
  scaleX: number;
  scaleY: number;
  playerSize: number;
  onOpenZone: (zone: CVArea) => void;
  onHoverZone: (label: string) => void;
}

export default function MapLayer({
  stageRef,
  zones,
  activeAreaId,
  visited,
  playerPosition,
  scaleX,
  scaleY,
  playerSize,
  onOpenZone,
  onHoverZone
}: MapLayerProps) {
  return e(
    'div',
    { className: 'map-scene' },
    e(
      'div',
      { className: 'map-frame', ref: stageRef },
      e('img', { className: 'map-image', src: '/reference-town.png', alt: 'Reference town map', draggable: false }),
      e(
        'div',
        { className: 'map-overlay' },
        zones.map((zone) => {
          const { box, sign } = zone.map;
          const isActive = activeAreaId === zone.id;
          const isVisited = visited.has(zone.id);
          return e(
            React.Fragment,
            { key: zone.id },
            e(
              'div',
              {
                className: `map-sign ${isActive ? 'active' : ''} ${isVisited ? 'visited' : ''}`,
                style: { left: `${sign.x * scaleX}px`, top: `${sign.y * scaleY}px` }
              },
              e('span', {
                className: 'map-sign-dot',
                style: { background: zone.accent, boxShadow: `0 0 0 4px ${zone.accent}22` }
              }),
              e('span', null, zone.label)
            ),
            e('button', {
              type: 'button',
              className: `map-hotspot ${isActive ? 'active' : ''} ${isVisited ? 'visited' : ''}`,
              style: {
                left: `${box.x * scaleX}px`,
                top: `${box.y * scaleY}px`,
                width: `${box.w * scaleX}px`,
                height: `${box.h * scaleY}px`
              },
              onClick: () => onOpenZone(zone),
              onMouseEnter: () => onHoverZone(zone.label),
              onMouseLeave: () => onHoverZone('')
            })
          );
        }),
        e(
          'div',
          {
            className: 'player',
            style: {
              left: `${playerPosition.x * scaleX}px`,
              top: `${playerPosition.y * scaleY}px`,
              width: `${playerSize * scaleX}px`,
              height: `${playerSize * scaleY}px`
            }
          },
          e('img', { className: 'player-sprite', src: '/player-sprite.svg', alt: '', draggable: false })
        )
      )
    )
  );
}
