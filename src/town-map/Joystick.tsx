import { useEffect, useRef } from 'react';
import type { PointerEvent } from 'react';
import type { Vec2 } from '../village/layout';
import { stickInput } from '../village/movement';

const REST: Vec2 = { x: 0, z: 0 };

/** Round stick: pull it to walk that way, further for faster. It springs back when let go. */
export default function Joystick({ onMove }: { onMove(direction: Vec2): void }) {
  const knob = useRef<HTMLDivElement>(null);
  const finger = useRef<number | null>(null);
  const latest = useRef(onMove);

  useEffect(() => {
    latest.current = onMove;
  });

  // Taken off the screen while held: nobody would report the release.
  useEffect(() => () => latest.current(REST), []);

  const pull = (event: PointerEvent<HTMLDivElement>) => {
    if (finger.current !== event.pointerId) return;
    const base = event.currentTarget.getBoundingClientRect();
    const reach = base.width / 2;
    const dx = event.clientX - base.left - reach;
    const dy = event.clientY - base.top - reach;
    const short = Math.min(1, reach / (Math.hypot(dx, dy) || 1));
    // The knob stays inside the ring.
    if (knob.current) knob.current.style.transform = `translate(${dx * short * 0.62}px, ${dy * short * 0.62}px)`;
    onMove(stickInput(dx / reach, dy / reach));
  };

  const release = (event: PointerEvent<HTMLDivElement>) => {
    if (finger.current !== event.pointerId) return;
    finger.current = null;
    if (knob.current) knob.current.style.transform = '';
    onMove(REST);
  };

  // Hidden from screen readers: the menu reaches every section without walking.
  return (
    <div
      className="stick"
      aria-hidden="true"
      onPointerDown={(event) => {
        if (finger.current !== null || event.button !== 0) return;
        finger.current = event.pointerId;
        event.currentTarget.setPointerCapture(event.pointerId);
        pull(event);
      }}
      onPointerMove={pull}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
      onContextMenu={(event) => event.preventDefault()}
    >
      <div className="stick-knob" ref={knob} />
    </div>
  );
}
