import {
  Children,
  type CSSProperties,
  Fragment,
  type ReactElement,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { flushSync } from 'react-dom';
import { ImageSlide } from './ImageSlide';
import { ChevronLeft, ChevronRight, PauseIcon, PlayIcon } from './icons';
import { canMove, clampIndex, cloneCount, isShown, maxIndex, move, normalizePerView, offset, settle, toIndex, toPos } from './state';
import type { AutoplayOptions, CarouselProps, Labels, SlideData, Slot } from './types';
import { useAutoplay } from './useAutoplay';
import { useSwipe } from './useSwipe';

const LABELS: Labels = {
  carousel: 'Carousel',
  prev: 'Previous slide',
  next: 'Next slide',
  slide: (n, t) => `${n} of ${t}`,
  goTo: (n) => `Go to slide ${n}`,
  pause: 'Pause slideshow',
  play: 'Play slideshow',
};

const ARROW = 'rcs-arrow absolute top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full ';
const D: Record<Slot | 'root', string> = {
  root: 'rcs-root group/rcs relative grid grid-rows-[minmax(0,1fr)] data-[dragging]:select-none',
  viewport: 'rcs-viewport grid grid-rows-[minmax(0,1fr)] overflow-hidden',
  track:
    'rcs-track min-w-0 gap-(--rcs-gap,0px) transition-transform duration-(--rcs-duration) data-[jumping]:transition-none group-data-[dragging]/rcs:transition-none',
  slide:
    'rcs-slide min-w-0 shrink-0 basis-[calc((100%_-_(var(--rcs-per-view,1)_-_1)_*_var(--rcs-gap,0px))_/_var(--rcs-per-view,1))]',
  arrow: 'bg-(--rcs-arrow-bg,rgb(0_0_0/0.4)) text-(--rcs-arrow-fg,white) disabled:cursor-default disabled:opacity-40',
  prev: ARROW + 'rcs-prev left-2',
  next: ARROW + 'rcs-next right-2',
  dots: 'rcs-dots absolute bottom-2 left-1/2 z-10 flex -translate-x-1/2',
  dot: 'rcs-dot h-6 cursor-pointer rounded-full bg-clip-content p-[9px]',
  dotActive: 'w-9 bg-(--rcs-dot-active,white)',
  pause:
    'rcs-pause absolute top-3 left-3 z-10 flex min-h-6 min-w-6 cursor-pointer items-center justify-center rounded-full p-1 bg-(--rcs-arrow-bg,rgb(0_0_0/0.4)) text-(--rcs-arrow-fg,white)',
};
const KEY = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--rcs-focus,currentColor)';
const DOT = 'w-6 bg-(--rcs-dot,rgb(255_255_255/0.5))';
const FADE = 'col-start-1 row-start-1 opacity-0 transition-opacity duration-(--rcs-duration) data-[active]:opacity-100';

const RM = '(prefers-reduced-motion: reduce)';
const hasMM = () => typeof matchMedia == 'function'; // absent in jsdom without a stub
const subscribeRM = (cb: () => void) => {
  if (!hasMM()) return () => {};
  const m = matchMedia(RM);
  m.addEventListener('change', cb);
  return () => m.removeEventListener('change', cb);
};

type Cls = string | false | null | undefined;
const join = (...c: Cls[]): string => c.filter(Boolean).join(' ');

export function Carousel<const T = SlideData>({
  children,
  slides,
  renderSlide,
  perView: perViewProp,
  gap,
  effect = 'slide',
  duration = 500,
  loop = true,
  autoplay = false,
  reducedMotion,
  swipe = true,
  keyboard = true,
  arrows = true,
  dots = true,
  startIndex = 0,
  onChange,
  prevIcon,
  nextIcon,
  className,
  classNames,
  mergeClassName,
  labels,
  style,
  onKeyDown,
  ...rest
}: CarouselProps<T>): ReactNode {
  const rootRef = useRef<HTMLElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);

  const L = { ...LABELS, ...labels };
  const merge = mergeClassName ?? join;
  // defaults first, caller classes last: (slot default, extra default, caller slot, caller extra)
  const cls = (slot: Slot, extra?: Cls, after?: Cls) => merge(D[slot], extra, classNames?.[slot], after);

  const slideList: ReactNode[] = [
    ...(slides ?? []).map((item, i) => {
      const { key, ...p } = item as SlideData;
      return <Fragment key={key ?? `s${i}`}>{renderSlide ? renderSlide(item, i) : <ImageSlide {...p} />}</Fragment>;
    }),
    ...Children.toArray(children),
  ];
  const count = slideList.length;
  const fade = effect === 'fade';
  const [pvRead, setPvRead] = useState<number | null>(null);
  const perView = fade ? 1 : normalizePerView(pvRead ?? perViewProp ?? 1);
  const fits = count <= perView;
  const c = cloneCount(effect, loop, count, perView);
  const max = maxIndex(count, perView, loop && !fits);

  const osReduce = useSyncExternalStore(subscribeRM, () => hasMM() && matchMedia(RM).matches, () => false);
  // `reducedMotion={false}` ignores the OS setting for this carousel, the object form opts out per aspect
  const rm = reducedMotion === false ? null : reducedMotion;
  const reduced = osReduce && reducedMotion !== false; // autoplay
  const instant = reduced && rm?.transitions !== false; // and transitions
  const dur = instant ? 0 : duration;

  // p = track position (clones included); c, n and v are the layout p was computed for.
  const [st, setSt] = useState(() => ({ p: toPos(clampIndex(startIndex, max), c), c, n: count, v: perView }));
  const [jumping, setJumping] = useState(false);
  const [dragPx, setDragOffset] = useState<number | null>(null);
  let pos = st.p;
  if (st.c !== c || st.n !== count || st.v !== perView) {
    // count, perView or clones changed: clamp the index and re-position without animation
    pos = toPos(clampIndex(toIndex(st.p, st.n, st.c), max), c);
    setSt({ p: pos, c, n: count, v: perView });
    setJumping(true);
  }
  const index = toIndex(pos, count, c);
  const o = offset(pos, count, perView, c);

  // Jump from a clone to its real slide with the transition off.
  const settleNow = () => {
    const p = settle(pos, count, c);
    if (p !== pos) {
      setSt((s) => ({ ...s, p }));
      setJumping(true);
    }
  };

  const go = (to: (p: number) => number) => {
    if (fits) return;
    const p = settle(pos, count, c);
    if (p !== pos) flushSync(settleNow); // a pending clone jump runs first, so the move starts from a real slide
    setSt((s) => ({ ...s, p: to(p) }));
  };
  const step = (d: -1 | 1) => go((p) => move(p, d, count, c, loop, max));
  const goTo = (i: number) => go(() => toPos(clampIndex(i, max), c));
  // `autoplay` (true) is the shorthand for the standard rotation: every 5 s
  const ap: AutoplayOptions =
    autoplay === true
      ? { delay: 5000 }
      : typeof autoplay === 'number' || autoplay === false
        ? { delay: autoplay }
        : autoplay;
  // a reduced-motion policy is applied here: 'respect' silences autoplay, 'allow' keeps it (transitions are instant anyway)
  const policy = ap.reducedMotion ?? rm?.autoplay ?? 'respect';
  const delay = !fits && ap.delay && (policy !== 'respect' || !reduced) ? ap.delay : false;
  // 'on-demand' waits for the play button, so the user starts the rotation themselves
  const startPaused = reduced && policy === 'on-demand';
  // the button is on unless turned off (WCAG 2.2.2); 'on-demand' always needs it, or rotation could never start
  const showPause = !!delay && (ap.pauseButton !== false || startPaused);
  // without loop, a tick at the last slide is a no-op (move clamps), so autoplay stops there
  const [paused, running, setPaused] = useAutoplay(delay, index, dragPx != null, rootRef, () => step(1), startPaused);
  // arrows, dots, keys and swipe pause autoplay; its own ticks do not
  const user = (f: () => void) => () => {
    const a = document.activeElement as HTMLButtonElement | null;
    flushSync(f);
    // focus in a slide that turned inert, or on an arrow that turned disabled, would drop to <body>
    if (a?.disabled || a?.closest('[inert]')) rootRef.current?.focus({ preventScroll: true });
    setPaused(true);
  };

  useSwipe({
    enabled: swipe && !fits,
    viewportRef,
    follow: !fade,
    perView,
    canMove: (d) => canMove(index, d, max, loop),
    onDrag: setDragOffset,
    onSwipe: (d) =>
      user(() => {
        step(d);
        setDragOffset(null); // in the same commit as the move, so the track animates from where it was dropped
      })(),
  });

  useLayoutEffect(() => {
    if (!jumping) return;
    void trackRef.current?.offsetWidth; // reflow so the jump lands before the transition comes back
    setJumping(false);
  }, [jumping]);

  useEffect(() => {
    if (settle(pos, count, c) === pos) return;
    const t = setTimeout(settleNow, dur + 50); // transitionend does not fire in a hidden tab or at 0 ms
    return () => clearTimeout(t);
  }, [pos, count, c, dur]);

  const last = useRef(index);
  useEffect(() => {
    if (last.current === index) return;
    last.current = index;
    onChange?.(index);
  });

  const hasSlides = count > 0;
  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      const v = parseFloat(getComputedStyle(el).getPropertyValue('--rcs-per-view'));
      flushSync(() => setPvRead(Number.isNaN(v) ? null : v)); // re-position before the next paint
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [perViewProp, hasSlides]);

  if (!hasSlides) return null;

  const slots = c ? [...slideList.slice(-c), ...slideList, ...slideList.slice(0, c)] : slideList;
  const nav = !fits;

  return (
    <section
      {...rest}
      ref={rootRef}
      className={merge(D.root, keyboard && KEY, className)}
      tabIndex={keyboard ? 0 : undefined}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || !keyboard || !nav || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
        if ((e.target as Element).closest('input,textarea,select,[contenteditable]')) return;
        e.preventDefault();
        user(() => step(e.key === 'ArrowLeft' ? -1 : 1))();
      }}
      aria-roledescription="carousel"
      aria-label={L.carousel}
      data-effect={effect}
      data-dragging={dragPx != null || undefined}
      style={
        {
          ...style,
          '--rcs-duration': `${dur}ms`,
          '--rcs-per-view': perViewProp == null ? undefined : normalizePerView(perViewProp),
          '--rcs-gap': gap,
        } as CSSProperties
      }
    >
      <div ref={viewportRef} className={cls('viewport', swipe && nav && 'touch-pan-y touch-pinch-zoom')}>
        <div
          ref={trackRef}
          className={cls('track', fade ? 'grid grid-rows-[minmax(0,1fr)]' : 'flex')}
          aria-live={running ? 'off' : 'polite'}
          data-jumping={jumping || undefined}
          style={
            fade
              ? undefined
              : {
                  transform: `translate3d(calc(${-o} * (100% + var(--rcs-gap,0px)) / var(--rcs-per-view,1) + ${dragPx ?? 0}px),0,0)`,
                }
          }
          onTransitionEnd={(e) => {
            if (e.target === trackRef.current && e.propertyName === 'transform') settleNow();
          }}
        >
          {slots.map((child, s) => {
            const i = toIndex(s, count, c);
            const hidden = !isShown(s, o, perView) || undefined;
            return (
              <div
                key={(s < c ? 'h' : s < c + count ? '' : 't') + ((child as ReactElement).key ?? i)}
                className={cls('slide', fade && FADE)}
                role="group"
                aria-roledescription="slide"
                aria-label={L.slide(i + 1, count)}
                data-active={s === pos || undefined}
                inert={hidden}
                aria-hidden={hidden}
              >
                {child}
              </div>
            );
          })}
        </div>
      </div>
      {nav && arrows && (
        <>
          <button
            type="button"
            className={cls('arrow', D.prev, classNames?.prev)}
            aria-label={L.prev}
            disabled={!canMove(index, -1, max, loop)}
            onClick={user(() => step(-1))}
          >
            {prevIcon ?? <ChevronLeft />}
          </button>
          <button
            type="button"
            className={cls('arrow', D.next, classNames?.next)}
            aria-label={L.next}
            disabled={!canMove(index, 1, max, loop)}
            onClick={user(() => step(1))}
          >
            {nextIcon ?? <ChevronRight />}
          </button>
        </>
      )}
      {showPause && (
        <button type="button" className={cls('pause')} aria-label={paused ? L.play : L.pause} onClick={() => setPaused(!paused)}>
          {paused ? <PlayIcon /> : <PauseIcon />}
        </button>
      )}
      {nav && dots && (
        <div className={cls('dots')}>
          {Array.from({ length: max + 1 }, (_, i) => (
            <button
              key={i}
              type="button"
              className={cls('dot', i === index ? D.dotActive : DOT, i === index && classNames?.dotActive)}
              aria-label={L.goTo(i + 1)}
              aria-current={i === index || undefined}
              onClick={user(() => goTo(i))}
            />
          ))}
        </div>
      )}
    </section>
  );
}
