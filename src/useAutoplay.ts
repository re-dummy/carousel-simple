import { type Dispatch, type RefObject, type SetStateAction, useEffect, useRef, useState } from 'react';

export type Autoplay = [paused: boolean, running: boolean, setPaused: Dispatch<SetStateAction<boolean>>];

// delay is false (or 0) when autoplay is off, reduced motion is on or nothing can move; otherwise autoplay is active.
// paused: set by the button or user navigation, kept until play. startPaused begins paused (reduced-motion 'on-demand').
// held (bits 1 hover, 2 keyboard focus inside, 4 hidden tab, or a drag): temporary. The timer runs only when neither applies.
export function useAutoplay(
  delay: number | false,
  index: number,
  dragging: boolean,
  rootRef: RefObject<HTMLElement | null>,
  onTick: () => void,
  startPaused = false,
): Autoplay {
  const [paused, setPaused] = useState(startPaused);
  const [held, setHeld] = useState(0);
  const tick = useRef(onTick);
  tick.current = onTick;
  const active = !!delay;
  const running = active && !paused && !held && !dragging;

  // the OS setting can flip while mounted: hold rotation until play rather than stopping a running carousel
  useEffect(() => {
    if (startPaused) setPaused(true);
  }, [startPaused]);

  useEffect(() => {
    const el = rootRef.current;
    if (!active || !el) return;
    const set = (b: number, on: boolean) => setHeld((h) => (on ? h | b : h & ~b));
    const hide = () => set(4, document.hidden);
    const ls: [string, (e: never) => void][] = [
      ['pointerenter', (e: PointerEvent) => set(1, e.pointerType === 'mouse')],
      ['pointerleave', () => set(1, false)],
      // keyboard focus only (a tap focuses the root too), and never the play/pause button, so Play restarts rotation;
      // focusout comes before focusin, so focus moving inside re-evaluates
      ['focusin', (e: FocusEvent) => set(2, (e.target as Element).matches(':focus-visible:not(.rcs-pause)'))],
      ['focusout', () => set(2, false)],
    ];
    hide();
    document.addEventListener('visibilitychange', hide);
    for (const [t, f] of ls) el.addEventListener(t, f as EventListener);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      for (const [t, f] of ls) el.removeEventListener(t, f as EventListener);
      setHeld(0);
    };
  }, [active, rootRef]);

  // restarts on every slide change; calls the latest onTick, so the move starts from the current position
  useEffect(() => {
    if (!running) return;
    const t = setTimeout(() => tick.current(), delay as number);
    return () => clearTimeout(t);
  }, [running, index, delay]);

  return [paused, running, setPaused];
}
