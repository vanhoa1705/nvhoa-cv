import { useState } from 'react';
import type { ReactNode } from 'react';
import { AreaList, LEVEL_NAMES } from './Hud';
import type { HudProps } from './Hud';
import Joystick from './Joystick';
import type { Vec2 } from '../village/layout';

type Sheet = 'menu' | 'map';

interface MobileHudProps
  extends Pick<
    HudProps,
    | 'heroCopy' | 'sections' | 'companies' | 'activeId' | 'visited' | 'sceneReady' | 'overview' | 'quality' | 'autoQuality'
  > {
  /** Held direction of the stick; zero when it is let go. */
  onStick(direction: Vec2): void;
  /** One line about what is going on; hidden behind an open sheet. */
  toast: ReactNode;
  renderMap(walkTo: (id: string) => void): ReactNode;
  onWalkTo(id: string): void;
  onOpenArea(id: string): void;
  onToggleView(): void;
  onNextQuality(): void;
}

/** The phone version: name on top, a thumb-sized bar at the bottom, and a sheet above it with the menu or the map. */
export default function MobileHud(props: MobileHudProps) {
  const { heroCopy, sceneReady, overview } = props;
  const [sheet, setSheet] = useState<Sheet | null>(null);
  // Without a village there is nothing to look at behind the menu.
  const shown = sceneReady ? sheet : 'menu';
  const toggle = (name: Sheet) => setSheet(sheet === name ? null : name);
  const thenClose = (run: (id: string) => void) => (id: string) => {
    setSheet(null);
    run(id);
  };
  const list = { activeId: props.activeId, visited: props.visited, onOpenArea: thenClose(props.onOpenArea) };

  return (
    <div className="phone-hud">
      <header className="card phone-title">
        <h1>{heroCopy.title}</h1>
        <p>{heroCopy.subtitle}</p>
      </header>
      <div className="phone-bottom">
        {shown === null && !overview && (
          <div className="phone-stick">
            <Joystick onMove={props.onStick} />
          </div>
        )}
        {(shown === null || !sceneReady) && props.toast}
        {shown === 'menu' && (
          <nav className="card phone-sheet" id="phone-sheet" aria-label="CV sections">
            <AreaList title="CV Sections" areas={props.sections} {...list} />
            <AreaList title="Work Experience" areas={props.companies} {...list} />
            {sceneReady && (
              <>
                <p className="phone-hint">Tap a building or the ground to walk there. Drag to look around, pinch to zoom.</p>
                <button type="button" className="chip" onClick={props.onNextQuality}>
                  Graphics: {LEVEL_NAMES[props.quality]}
                  {props.autoQuality && ' (auto)'}
                </button>
              </>
            )}
          </nav>
        )}
        {shown === 'map' && (
          <div className="phone-map" id="phone-sheet">
            {props.renderMap(thenClose(props.onWalkTo))}
          </div>
        )}
        {sceneReady && (
          <div className="card phone-bar">
            <button type="button" aria-expanded={sheet === 'menu'} aria-controls="phone-sheet" onClick={() => toggle('menu')}>
              CV menu
            </button>
            <button type="button" aria-expanded={sheet === 'map'} aria-controls="phone-sheet" onClick={() => toggle('map')}>
              Map
            </button>
            <button
              type="button"
              onClick={() => {
                setSheet(null);
                props.onToggleView();
              }}
            >
              {overview ? 'Follow' : 'Village view'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
