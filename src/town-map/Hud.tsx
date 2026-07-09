import React from 'react';
import type { CVArea, CVHeroCopy, CVLegendItem } from '../cv-types';

const e: typeof React.createElement = React.createElement;

type Direction = 'up' | 'down' | 'left' | 'right';

interface HudProps {
  heroCopy: CVHeroCopy;
  legend: CVLegendItem[];
  hoveredLabel: string;
  showHowTo: boolean;
  compactHudOpen: boolean;
  quickVisitZones: CVArea[];
  workVisitZones: CVArea[];
  activeAreaId: string | null;
  visited: Set<string>;
  onOpenZone: (zone: CVArea) => void;
  onToggleHowTo: () => void;
  onToggleHud: () => void;
  onMoveStart: (direction: Direction) => void;
  onMoveEnd: (direction: Direction) => void;
}

function DirectionButton({
  label,
  direction,
  onMoveStart,
  onMoveEnd
}: {
  label: string;
  direction: Direction;
  onMoveStart: (direction: Direction) => void;
  onMoveEnd: (direction: Direction) => void;
}) {
  return e(
    'button',
    {
      type: 'button',
      className: 'dpad-btn',
      onPointerDown: () => onMoveStart(direction),
      onPointerUp: () => onMoveEnd(direction),
      onPointerLeave: () => onMoveEnd(direction)
    },
    label
  );
}

export default function Hud({
  heroCopy,
  legend,
  hoveredLabel,
  showHowTo,
  compactHudOpen,
  quickVisitZones,
  workVisitZones,
  activeAreaId,
  visited,
  onOpenZone,
  onToggleHowTo,
  onToggleHud,
  onMoveStart,
  onMoveEnd
}: HudProps) {
  return e(
    React.Fragment,
    null,
    e(
      'div',
      { className: 'left-stack' },
      e(
        'div',
        { className: 'top-bar' },
        e(
          'div',
          { className: 'hero-card' },
          e('h1', null, heroCopy.title),
          e('p', null, heroCopy.subtitle),
          e('p', { style: { marginTop: 12, color: '#d4e8ff' } }, heroCopy.intro)
        )
      ),
      e(
        'div',
        { className: 'legend-card' },
        e('h3', null, 'Town guide'),
        e(
          'div',
          { className: 'legend-list' },
          legend.map((item) =>
            e(
              'div',
              { className: 'legend-item', key: item.label },
              e('span', { className: 'dot', style: { background: item.color } }),
              e('span', null, item.label)
            )
          )
        ),
        e(
          'div',
          { style: { marginTop: 14, display: 'grid', gap: 12 } },
          e(
            'div',
            { style: { display: 'grid', gap: 8 } },
            e('p', { style: { fontSize: 12, color: '#c6d8f3', margin: 0 } }, 'CV Sections'),
            e(
              'div',
              { className: 'location-strip' },
              quickVisitZones.map((zone) =>
                e(
                  'button',
                  {
                    key: zone.id,
                    type: 'button',
                    className: `chip ${visited.has(zone.id) ? 'visited' : ''} ${activeAreaId === zone.id ? 'active' : ''}`,
                    onClick: () => onOpenZone(zone)
                  },
                  zone.label
                )
              )
            )
          ),
          e(
            'div',
            { style: { display: 'grid', gap: 8 } },
            e('p', { style: { fontSize: 12, color: '#c6d8f3', margin: 0 } }, 'Work Experience'),
            e(
              'div',
              { className: 'location-strip' },
              workVisitZones.map((zone) =>
                e(
                  'button',
                  {
                    key: zone.id,
                    type: 'button',
                    className: `chip ${visited.has(zone.id) ? 'visited' : ''} ${activeAreaId === zone.id ? 'active' : ''}`,
                    onClick: () => onOpenZone(zone)
                  },
                  zone.label
                )
              )
            )
          )
        )
      )
    ),
    e(
      'button',
      {
        type: 'button',
        className: 'hud-toggle',
        onClick: onToggleHud,
        'aria-label': compactHudOpen ? 'Hide HUD cards' : 'Show HUD cards',
        'aria-pressed': compactHudOpen
      },
      compactHudOpen ? 'Hide UI' : 'Show UI'
    ),
    e(
      'div',
      { className: 'right-rail' },
      showHowTo &&
        e(
          'div',
          { className: 'help-card help-card-right' },
          e('h3', null, 'How to explore'),
          e('p', null, heroCopy.hint),
          e('p', { style: { marginTop: 10 } }, heroCopy.footer)
        ),
      e(
        'div',
        { className: 'dpad' },
        e(
          'div',
          { className: 'dpad-header' },
          e('div', { className: 'dpad-title' }, 'Move'),
          e(
            'button',
            {
              type: 'button',
              className: 'help-toggle',
              onClick: onToggleHowTo,
              'aria-label': 'Toggle how to explore',
              'aria-pressed': showHowTo
            },
            '?'
          )
        ),
        e(
          'div',
          { className: 'dpad-grid' },
          e('span', { className: 'dpad-spacer' }),
          e(DirectionButton, { label: '▲', direction: 'up', onMoveStart, onMoveEnd }),
          e('span', { className: 'dpad-spacer' }),
          e(DirectionButton, { label: '◀', direction: 'left', onMoveStart, onMoveEnd }),
          e(DirectionButton, { label: '▼', direction: 'down', onMoveStart, onMoveEnd }),
          e(DirectionButton, { label: '▶', direction: 'right', onMoveStart, onMoveEnd })
        )
      )
    )
  );
}
