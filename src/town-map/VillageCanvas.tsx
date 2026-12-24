import { useEffect, useRef } from 'react';
import { VillageScene } from '../village/village-scene';

/** Mounts the 3D village. Each mount gets its own canvas, because a disposed WebGL context cannot be used again. */
export default function VillageCanvas() {
  const holder = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const parent = holder.current;
    const canvas = document.createElement('canvas');
    canvas.style.cssText = 'display:block;width:100%;height:100%';
    parent.append(canvas);
    const abort = new AbortController();
    let scene: VillageScene | null = null;
    const resize = () => scene?.resize(parent.clientWidth, parent.clientHeight, window.devicePixelRatio);
    const observer = new ResizeObserver(resize);
    const ignore = () => {};
    VillageScene.create(
      canvas,
      {
        onSiteClick: (id) => scene?.walkTo(id),
        onHover: ignore,
        onArrive: (id) => console.log(`arrive ${id}`),
        onLeave: (id) => console.log(`leave ${id}`),
        onProgress: (done, total) => console.log(`village ${done}/${total}`),
        onContextLost: ignore,
        onFrame: ignore
      },
      abort.signal
    ).then(
      (created) => {
        scene = created;
        Object.assign(window, { village: created });
        resize();
        observer.observe(parent);
      },
      (error) => {
        if (!abort.signal.aborted) console.error(error);
      }
    );
    return () => {
      abort.abort();
      observer.disconnect();
      scene?.dispose();
      canvas.remove();
    };
  }, []);

  return <div ref={holder} style={{ position: 'fixed', inset: 0 }} />;
}
