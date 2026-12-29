import { type RefObject, useEffect, useRef } from 'react';

export type SwipeOptions = {
  enabled: boolean;
  viewportRef: RefObject<HTMLDivElement | null>;
  follow: boolean;
  perView: number;
  canMove: (d: -1 | 1) => boolean;
  onDrag: (px: number | null) => void;
  onSwipe: (d: -1 | 1) => void;
};

// Pointer swipe on the viewport. Takes over only on a mostly horizontal move past 6 px,
// so vertical scroll stays with the browser (touch-action: pan-y).
export function useSwipe(opts: SwipeOptions): void {
  const o = useRef(opts);
  o.current = opts;
  const { enabled, viewportRef } = opts;

  useEffect(() => {
    const el = viewportRef.current;
    if (!enabled || !el) return;
    let s: { id: number; x: number; y: number; t: number; on: boolean } | null = null;
    let dx = 0;
    const unswallow = () => el.removeEventListener('click', swallow, true);
    const swallow = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
      unswallow();
    };

    const down = (e: PointerEvent) => {
      if (s?.on || !e.isPrimary || e.button !== 0) return;
      unswallow(); // no click followed the last drag
      s = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, on: false };
      dx = 0;
    };
    const move = (e: PointerEvent) => {
      if (s?.id !== e.pointerId) return;
      if (!e.buttons) return end(e); // released outside the viewport before a takeover: drop the stale gesture
      dx = e.clientX - s.x;
      if (!s.on) {
        if (Math.abs(dx) <= 6 || Math.abs(dx) <= Math.abs(e.clientY - s.y)) return;
        s.on = true;
        try {
          el.setPointerCapture(e.pointerId);
        } catch {} // NotFoundError for a pointer that is not active (synthetic events)
        el.addEventListener('click', swallow, true);
      }
      const { follow, canMove, onDrag } = o.current;
      onDrag(follow ? (canMove(dx < 0 ? 1 : -1) ? dx : dx * 0.3) : 0);
    };
    const end = (e: PointerEvent) => {
      // a touch child loses its implicit capture to the viewport at takeover; only the viewport's own loss ends the drag
      if (s?.id !== e.pointerId || (e.type === 'lostpointercapture' && e.target !== el)) return;
      const { on, t } = s;
      s = null;
      if (!on) return;
      setTimeout(unswallow); // a real click comes in this task; none follows a touch drag or a release outside
      const { perView, canMove, onDrag, onSwipe } = o.current;
      const d = dx < 0 ? 1 : -1;
      const a = Math.abs(dx);
      if (e.type === 'pointerup' && canMove(d) && (a > (0.15 * el.clientWidth) / perView || a / (e.timeStamp - t) > 0.3)) onSwipe(d);
      onDrag(null);
    };

    const ls: [string, (e: PointerEvent) => void][] = [
      ['pointerdown', down],
      ['pointermove', move],
      ['pointerup', end],
      ['pointercancel', end],
      ['lostpointercapture', end],
      ['dragstart', (e) => e.preventDefault()], // native link/image drag would cancel the pointer
    ];
    for (const [t, f] of ls) el.addEventListener(t, f as EventListener);
    return () => {
      for (const [t, f] of ls) el.removeEventListener(t, f as EventListener);
      unswallow();
      if (s?.on) o.current.onDrag(null);
    };
  }, [enabled, viewportRef]);
}
