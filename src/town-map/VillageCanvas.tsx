import { useEffect, useRef } from 'react';
import type { CVArea } from '../cv-types';
import type { QualityLevel } from '../village/quality';
import { VillageScene } from '../village/village-scene';

export interface VillageCanvasProps {
  areas: readonly CVArea[];
  activeId: string | null;
  visited: readonly string[];
  /** Signs stay below this line, in pixels from the top. */
  signTop: number;
  onReady(scene: VillageScene): void;
  onProgress(done: number, total: number): void;
  onSiteClick(id: string): void;
  onArrive(id: string): void;
  onLeave(id: string): void;
  onQuality(level: QualityLevel): void;
  /** No WebGL2, the scene failed to build, or the graphics card dropped it. */
  onUnavailable(): void;
}

/** Shows the 3D village with a clickable name sign over every landmark. */
export default function VillageCanvas(props: VillageCanvasProps) {
  const { areas, activeId, visited, onSiteClick } = props;
  const holder = useRef<HTMLDivElement>(null);
  const signs = useRef(new Map<string, HTMLButtonElement>());
  const latest = useRef(props);

  useEffect(() => {
    latest.current = props;
  });

  useEffect(() => {
    const parent = holder.current;
    if (!parent) return undefined;
    if (!VillageScene.supported()) {
      latest.current.onUnavailable();
      return undefined;
    }
    // Each mount gets its own canvas, because a disposed WebGL context cannot be used again.
    const canvas = document.createElement('canvas');
    canvas.className = 'village-view';
    parent.prepend(canvas);
    const abort = new AbortController();
    let scene: VillageScene | null = null;
    const resize = () => scene?.resize(parent.clientWidth, parent.clientHeight, window.devicePixelRatio);
    const observer = new ResizeObserver(resize);

    const placeSign = (id: string, x: number, y: number, visible: boolean) => {
      const sign = signs.current.get(id);
      if (!sign) return;
      sign.style.visibility = visible ? 'visible' : 'hidden';
      // The sign of a tall landmark stays readable at the top edge when its roof is out of the picture.
      if (visible) sign.style.transform = `translate(-50%, -100%) translate(${x}px, ${Math.max(y, latest.current.signTop)}px)`;
    };
    const markHovered = (hovered: string | null) => {
      signs.current.forEach((sign, id) => sign.classList.toggle('hovered', id === hovered));
    };

    VillageScene.create(
      canvas,
      {
        onSiteClick: (id) => latest.current.onSiteClick(id),
        onHover: markHovered,
        onArrive: (id) => latest.current.onArrive(id),
        onLeave: (id) => latest.current.onLeave(id),
        onProgress: (done, total) => latest.current.onProgress(done, total),
        onQuality: (level) => latest.current.onQuality(level),
        onContextLost: () => latest.current.onUnavailable(),
        onFrame: () => scene?.projectLabels(placeSign)
      },
      abort.signal
    ).then(
      (created) => {
        scene = created;
        resize();
        observer.observe(parent);
        latest.current.onReady(created);
        if (new URLSearchParams(window.location.search).has('bench')) {
          import('../village/bench').then(({ runBench }) => runBench(created)).catch(console.error);
        }
      },
      (error) => {
        if (abort.signal.aborted) return;
        console.error(error);
        latest.current.onUnavailable();
      }
    );
    return () => {
      abort.abort();
      observer.disconnect();
      scene?.dispose();
      canvas.remove();
    };
  }, []);

  return (
    <div ref={holder} className="village">
      {areas.map((area) => (
        <button
          key={area.id}
          ref={(node) => {
            if (node) signs.current.set(area.id, node);
            else signs.current.delete(area.id);
          }}
          type="button"
          className={`sign ${visited.includes(area.id) ? 'visited' : ''} ${activeId === area.id ? 'active' : ''}`}
          style={{ borderColor: area.accent }}
          onClick={() => onSiteClick(area.id)}
        >
          {area.label.split(' ')[0]}
          <span className="sign-rest">{area.label.slice(area.label.split(' ')[0].length)}</span>
        </button>
      ))}
    </div>
  );
}
