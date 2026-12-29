'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import type { RefObject } from 'react';
import type { CVArea, CVCompany } from './cv-types';
import { companies, heroCopy, legend, locations } from './town-data';
import Hud from './town-map/Hud';
import MobileHud from './town-map/MobileHud';
import Minimap from './town-map/Minimap';
import Panel from './town-map/Panel';
import { INITIAL_FLOW, areaFlow } from './town-map/area-flow';
import { useDialogFocus } from './town-map/use-dialog-focus';
import type { Vec2 } from './village/layout';
import { KeyState } from './village/movement';
import { nextLevel, readStoredLevel, storeLevel } from './village/quality';
import type { QualityLevel } from './village/quality';
import type { VillageCanvasProps } from './town-map/VillageCanvas';
import type { VillageScene } from './village/village-scene';

/** Stands in for the village when its code cannot be downloaded, so that the menu stays usable. */
function MissingVillage({ onUnavailable }: { onUnavailable(): void }) {
  useEffect(onUnavailable, []);
  return null;
}

const VillageCanvas = dynamic<VillageCanvasProps>(
  () =>
    import('./town-map/VillageCanvas').catch((error) => {
      console.error(error);
      return { default: MissingVillage };
    }),
  { ssr: false }
);

// Asked for before React has started, so that the download does not wait for it. Errors are handled above.
if (typeof window !== 'undefined') import('./town-map/VillageCanvas').catch(() => {});

const AREAS: readonly CVArea[] = [...locations, ...companies];
const NO_SCENE = '3D view is not available on this device. You can still read every section from the menu.';
/** Narrow windows, and phones held sideways. */
const PHONE = '(max-width: 820px), (pointer: coarse) and (max-height: 500px)';
/** `unknown` until the browser has told its size. */
type Screen = 'unknown' | 'mobile' | 'desktop';
const SIGN_TOP = { mobile: 128, desktop: 44 };

const STANDING: Vec2 = { x: 0, z: 0 };

const browserStorage = () => window.localStorage;
const areaById = (id: string | null) => AREAS.find((area) => area.id === id) ?? null;
const isCompany = (area: CVArea | null): area is CVCompany => area !== null && 'projects' in area;

function useScreen(): Screen {
  const [screen, setScreen] = useState<Screen>('unknown');
  useEffect(() => {
    const query = window.matchMedia(PHONE);
    const sync = () => setScreen(query.matches ? 'mobile' : 'desktop');
    sync();
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);
  return screen;
}

export default function TownMapApp() {
  const screen = useScreen();
  const [flow, dispatch] = useReducer(areaFlow, INITIAL_FLOW);
  const [scene, setScene] = useState<VillageScene | null>(null);
  const [progress, setProgress] = useState(0);
  const [unavailable, setUnavailable] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [showHowTo, setShowHowTo] = useState(false);
  const [hudOpen, setHudOpen] = useState(true);
  const [overview, setOverview] = useState(false);
  const [quality, setQuality] = useState<QualityLevel>('high');
  const [autoQuality, setAutoQuality] = useState(true);
  const [keys] = useState(() => new KeyState());
  const stick = useRef(STANDING);

  const active = areaById(flow.active);
  const pending = areaById(flow.pending);
  const projectCount = isCompany(active) ? active.projects.length : 0;
  const locked = active !== null || pending !== null;
  const hasScene = !unavailable;
  const mobile = screen === 'mobile';
  const { background, target } = useDialogFocus(active?.id ?? (pending && `enter-${pending.id}`));

  const steer = useCallback(() => {
    const { x, z } = stick.current;
    scene?.setInput(x !== 0 || z !== 0 ? stick.current : keys.direction());
  }, [scene, keys]);

  const holdArrow = (code: string) => {
    if (locked) return;
    keys.press(code);
    steer();
  };
  const releaseArrow = (code: string) => {
    keys.release(code);
    steer();
  };
  /** Phones walk with a stick instead of the arrows. */
  const pullStick = (direction: Vec2) => {
    stick.current = locked ? STANDING : direction;
    steer();
  };

  const openArea = (id: string) => {
    dispatch({ type: 'open', id });
    scene?.standAt(id);
    setOverview(false);
    setToast(`${areaById(id)?.label} is open.`);
  };

  const confirmEnter = () => {
    dispatch({ type: 'confirm' });
    setToast(`${pending?.label} is open.`);
  };

  const leave = () => {
    dispatch({ type: active ? 'close' : 'decline' });
    setToast('Keep exploring the village.');
  };

  const moveProject = (delta: number) => dispatch({ type: 'project', delta, count: projectCount });

  const walkTo = (id: string) => {
    scene?.walkTo(id);
    setToast(`Walking to ${areaById(id)?.label}...`);
  };

  const toggleView = () => {
    if (overview) scene?.follow();
    else scene?.showOverview();
    setOverview(!overview);
  };

  const chooseQuality = (level: QualityLevel) => {
    setQuality(level);
    setAutoQuality(false);
    storeLevel(browserStorage, level);
  };

  const loseScene = () => {
    setScene(null);
    setUnavailable(true);
    setHudOpen(true);
  };

  useEffect(() => {
    if (locked) {
      keys.clear();
      stick.current = STANDING;
    }
    steer();
    scene?.setPaused(locked);
  }, [scene, locked, keys, steer]);

  useEffect(() => {
    const stored = readStoredLevel(browserStorage);
    if (!stored) {
      // Phones begin in the middle: most are too slow for the full picture.
      if (window.matchMedia(PHONE).matches) setQuality('medium');
      return;
    }
    setQuality(stored);
    setAutoQuality(false);
  }, []);

  useEffect(() => {
    scene?.setQuality(quality, !autoQuality);
  }, [scene, quality, autoQuality]);

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const { code } = event;
    if (code === 'Escape' && locked) {
      leave();
    } else if (pending && !(event.target instanceof HTMLButtonElement) && (code === 'Enter' || code === 'NumpadEnter')) {
      event.preventDefault();
      confirmEnter();
    } else if (projectCount > 0 && (code === 'ArrowLeft' || code === 'ArrowRight')) {
      event.preventDefault();
      moveProject(code === 'ArrowLeft' ? -1 : 1);
    } else if (!locked && scene && keys.press(code)) {
      event.preventDefault();
      steer();
    }
  };
  const onKeyDown = useRef(handleKeyDown);
  useEffect(() => {
    onKeyDown.current = handleKeyDown;
  });

  useEffect(() => {
    const down = (event: KeyboardEvent) => onKeyDown.current(event);
    const up = (event: KeyboardEvent) => {
      keys.release(event.code);
      steer();
    };
    // Keys released in another window never report back.
    const stop = () => {
      keys.clear();
      stick.current = STANDING;
      steer();
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', stop);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', stop);
    };
  }, [keys, steer]);

  const welcomeTip = mobile ? 'Tap a place or pull the stick to walk.' : 'Click a landmark, or walk with WASD or the arrows.';
  const status = !locked && (
    <div className="toast" role="status">
      {hasScene ? toast ?? welcomeTip : NO_SCENE}
    </div>
  );

  return (
    <div className={mobile ? 'app mobile' : 'app'}>
      <div ref={background}>
        {screen !== 'unknown' && hasScene && (
          <VillageCanvas
            areas={AREAS}
            activeId={flow.active}
            visited={flow.visited}
            signTop={mobile ? SIGN_TOP.mobile : SIGN_TOP.desktop}
            onReady={setScene}
            onProgress={(done, total) => setProgress(done / total)}
            onSiteClick={walkTo}
            onArrive={(id) => dispatch({ type: 'arrive', id })}
            onLeave={() => dispatch({ type: 'leaveDoor' })}
            onQuality={setQuality}
            onUnavailable={loseScene}
          />
        )}
        {hasScene && !scene && (
          <div className="card loading-card" role="status">
            <p>Building the village...</p>
            <progress value={progress} max={1} aria-label="Building the village" />
          </div>
        )}
        {(scene || !hasScene) && mobile && (
          <MobileHud
            heroCopy={heroCopy}
            sections={locations}
            companies={companies}
            activeId={flow.active}
            visited={flow.visited}
            sceneReady={scene !== null}
            overview={overview}
            quality={quality}
            autoQuality={autoQuality}
            toast={status}
            renderMap={(onWalkTo) => scene && <Minimap scene={scene} areas={AREAS} onWalkTo={onWalkTo} />}
            onWalkTo={walkTo}
            onOpenArea={openArea}
            onToggleView={toggleView}
            onNextQuality={() => chooseQuality(nextLevel(quality))}
            onStick={pullStick}
          />
        )}
        {(scene || !hasScene) && !mobile && (
          <div className={`scene-hud ${hudOpen ? '' : 'hud-closed'}`}>
            <Hud
              heroCopy={heroCopy}
              legend={legend}
              showHowTo={showHowTo}
              map={scene && <Minimap scene={scene} areas={AREAS} onWalkTo={walkTo} />}
              open={hudOpen}
              sections={locations}
              companies={companies}
              activeId={flow.active}
              visited={flow.visited}
              sceneReady={scene !== null}
              overview={overview}
              quality={quality}
              autoQuality={autoQuality}
              onOpenArea={openArea}
              onToggleHowTo={() => setShowHowTo((current) => !current)}
              onToggleOpen={() => setHudOpen((current) => !current)}
              onToggleView={toggleView}
              onNextQuality={() => chooseQuality(nextLevel(quality))}
              onArrowDown={holdArrow}
              onArrowUp={releaseArrow}
            />
            {status}
          </div>
        )}
      </div>
      {pending && (
        <div className="confirm-backdrop" onClick={leave}>
          <div
            className="card confirm-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
            onClick={(event) => event.stopPropagation()}
          >
            <h3 id="confirm-title">Enter {pending.label}?</h3>
            <p>This opens the full CV section for this landmark.</p>
            <div className="confirm-actions">
              <button type="button" className="confirm-btn secondary" onClick={leave}>
                Not now
              </button>
              <button type="button" className="confirm-btn primary" onClick={confirmEnter} ref={target as RefObject<HTMLButtonElement>}>
                Enter
              </button>
            </div>
          </div>
        </div>
      )}
      <Panel
        activeArea={active}
        dialogRef={target}
        projectIndex={flow.projectIndex}
        onPrevProject={() => moveProject(-1)}
        onNextProject={() => moveProject(1)}
        onClose={leave}
      />
    </div>
  );
}
