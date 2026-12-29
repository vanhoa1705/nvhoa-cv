import type { CVArea, CVHeroCopy, CVLegendItem } from '../cv-types';
import type { ReactNode } from 'react';
import type { QualityLevel } from '../village/quality';

export const LEVEL_NAMES: Record<QualityLevel, string> = { high: 'High', medium: 'Medium', low: 'Low' };

const ARROWS = [
  { code: 'ArrowUp', label: '▲', name: 'Walk up' },
  { code: 'ArrowLeft', label: '◀', name: 'Walk left' },
  { code: 'ArrowDown', label: '▼', name: 'Walk down' },
  { code: 'ArrowRight', label: '▶', name: 'Walk right' }
] as const;

export interface HudProps {
  heroCopy: CVHeroCopy;
  legend: readonly CVLegendItem[];
  showHowTo: boolean;
  /** The small map; the help card takes its place while it is open. */
  map: ReactNode;
  open: boolean;
  sections: readonly CVArea[];
  companies: readonly CVArea[];
  activeId: string | null;
  visited: readonly string[];
  /** False when the village cannot be shown: only the menu is there. */
  sceneReady: boolean;
  overview: boolean;
  quality: QualityLevel;
  /** Chosen by the scene rather than by the visitor. */
  autoQuality: boolean;
  onOpenArea(id: string): void;
  onToggleHowTo(): void;
  onToggleOpen(): void;
  onToggleView(): void;
  onNextQuality(): void;
  onArrowDown(code: string): void;
  onArrowUp(code: string): void;
}

/** Four arrows that walk the visitor for as long as they are held. */
export function ArrowPad({ onArrowDown, onArrowUp }: Pick<HudProps, 'onArrowDown' | 'onArrowUp'>) {
  return (
    <div className="dpad-grid">
      {ARROWS.map(({ code, label, name }) => (
        <button
          key={code}
          type="button"
          className={`dpad-btn ${code}`}
          aria-label={name}
          onPointerDown={() => onArrowDown(code)}
          onPointerUp={() => onArrowUp(code)}
          onPointerLeave={() => onArrowUp(code)}
          onPointerCancel={() => onArrowUp(code)}
          // A long press must not open the menu of the browser.
          onContextMenu={(event) => event.preventDefault()}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export function AreaList({
  title,
  areas,
  activeId,
  visited,
  onOpenArea
}: { title: string; areas: readonly CVArea[] } & Pick<HudProps, 'activeId' | 'visited' | 'onOpenArea'>) {
  return (
    <div className="area-list">
      <p className="area-list-title">{title}</p>
      <div className="location-strip">
        {areas.map((area) => (
          <button
            key={area.id}
            type="button"
            className={`chip ${visited.includes(area.id) ? 'visited' : ''} ${activeId === area.id ? 'active' : ''}`}
            onClick={() => onOpenArea(area.id)}
          >
            {area.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function Hud(props: HudProps) {
  const { heroCopy, legend, showHowTo, open, sections, companies, sceneReady, overview } = props;
  const list = { activeId: props.activeId, visited: props.visited, onOpenArea: props.onOpenArea };
  return (
    <>
      <div className="left-stack">
        <div className="card hero-card">
          <h1>{heroCopy.title}</h1>
          <p className="hero-role">{heroCopy.subtitle}</p>
          {sceneReady && <p>{heroCopy.intro}</p>}
        </div>
        <nav className="card legend-card" aria-label="CV sections">
          {sceneReady && (
            <>
              <h3>Village guide</h3>
              <div className="legend-list">
                {legend.map((item) => (
                  <div className="legend-item" key={item.label}>
                    <span className="dot" style={{ background: item.color }} />
                    <span>{item.label}</span>
                  </div>
                ))}
              </div>
            </>
          )}
          <AreaList title="CV Sections" areas={sections} {...list} />
          <AreaList title="Work Experience" areas={companies} {...list} />
        </nav>
      </div>
      {sceneReady && (
        <div className="top-actions">
          <button type="button" className="pill" onClick={props.onToggleView}>
            {overview ? 'Follow' : 'Village view'}
          </button>
          <button type="button" className="pill" onClick={props.onNextQuality}>
            Graphics: {LEVEL_NAMES[props.quality]}
            {props.autoQuality && ' (auto)'}
          </button>
          <button
            type="button"
            className="pill"
            onClick={props.onToggleOpen}
            aria-label={open ? 'Hide HUD cards' : 'Show HUD cards'}
            aria-pressed={open}
          >
            {open ? 'Hide UI' : 'Show UI'}
          </button>
        </div>
      )}
      {sceneReady && (
        <div className="right-rail">
          {showHowTo ? (
            <div className="card help-card">
              <h3>How to explore</h3>
              <p>{heroCopy.hint}</p>
              <p>{heroCopy.footer}</p>
            </div>
          ) : (
            props.map
          )}
          <div className="card dpad">
            <div className="dpad-header">
              <span className="dpad-title">Move</span>
              <button
                type="button"
                className="help-toggle"
                onClick={props.onToggleHowTo}
                aria-label="Toggle how to explore"
                aria-pressed={showHowTo}
              >
                ?
              </button>
            </div>
            <ArrowPad onArrowDown={props.onArrowDown} onArrowUp={props.onArrowUp} />
          </div>
        </div>
      )}
    </>
  );
}
