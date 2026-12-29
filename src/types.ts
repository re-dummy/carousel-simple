import type { HTMLAttributes, ImgHTMLAttributes, Key, ReactNode } from 'react';

export type Slot = 'viewport' | 'track' | 'slide' | 'arrow' | 'prev' | 'next' | 'dots' | 'dot' | 'dotActive' | 'pause';

export type Labels = {
  carousel: string;
  prev: string;
  next: string;
  slide: (n: number, total: number) => string;
  goTo: (n: number) => string;
  pause: string;
  play: string;
};

/** What `prefers-reduced-motion: reduce` does to autoplay. */
export type AutoplayPolicy = 'respect' | 'allow' | 'on-demand';

export type AutoplayOptions = {
  /** Delay in ms. */
  delay: number | false;
  /** Show the play/pause button. Default true; `false` hides it, except under `on-demand`, which needs it to start. */
  pauseButton?: boolean;
  /**
   * `respect` (default) turns autoplay off, `allow` keeps rotating with instant transitions (the carousel never
   * animates under reduced motion), `on-demand` starts paused with a play button until the user presses it.
   */
  reducedMotion?: AutoplayPolicy;
};

/** Per-carousel answer to `prefers-reduced-motion: reduce`; `false` ignores the setting for this carousel. */
export type ReducedMotionOptions = {
  /** Instant transitions instead of animations. Default true. */
  transitions?: boolean;
  /** Autoplay policy. Default `'respect'`. */
  autoplay?: AutoplayPolicy;
};

export type ImageSlideProps = Omit<ImgHTMLAttributes<HTMLImageElement>, 'children'> & {
  src: string;
  alt: string;
  heading?: ReactNode;
  text?: ReactNode;
  /** Wraps the slide in `<a>`. */
  href?: string;
  /** How the image fills the slide box. Default 'cover'. */
  fit?: 'cover' | 'contain';
  /** The slide box. */
  className?: string;
  imageClassName?: string;
  captionClassName?: string;
};

export type SlideData = ImageSlideProps & { key?: Key };

/** `slides` items render first, then `children`. `renderSlide` is required when `T` is not `SlideData`. */
export type CarouselProps<T = SlideData> = {
  /** Each child is one slide; `null` and `false` are skipped. */
  children?: ReactNode;
  /** Rendered before the children. An item's `key` property is its React key, else `s${i}`. */
  slides?: readonly T[];
  /** Slides per view, >= 1, fractional allowed. Default 1. */
  perView?: number;
  /** CSS length between slides. Default '0px'. */
  gap?: string;
  /** Default 'slide'. */
  effect?: 'slide' | 'fade';
  /** Transition in ms. Default 500. */
  duration?: number;
  /** Default true. */
  loop?: boolean;
  /**
   * `true` rotates every 5 s; a number is the delay in ms. Every form shows a play/pause button; the object form can
   * hide it (`pauseButton: false`) and sets the reduced-motion policy. Default false.
   */
  autoplay?: boolean | number | AutoplayOptions;
  /** What `prefers-reduced-motion: reduce` does here. Default: instant transitions, no autoplay. */
  reducedMotion?: false | ReducedMotionOptions;
  /** Touch, pen and mouse. Default true. */
  swipe?: boolean;
  /** Default true. */
  keyboard?: boolean;
  /** Default true. */
  arrows?: boolean;
  /** Default true. */
  dots?: boolean;
  /** Default 0. */
  startIndex?: number;
  /** Called after the active slide changes, never on the first render. */
  onChange?: (index: number) => void;
  prevIcon?: ReactNode;
  nextIcon?: ReactNode;
  /** Root classes. */
  className?: string;
  classNames?: Partial<Record<Slot, string>>;
  mergeClassName?: (...classes: Array<string | false | null | undefined>) => string;
  labels?: Partial<Labels>;
} & ([T] extends [SlideData]
  ? { /** Default: `<ImageSlide {...slide} />`. */ renderSlide?: (slide: T, index: number) => ReactNode }
  : { renderSlide: (slide: T, index: number) => ReactNode }) &
  Omit<HTMLAttributes<HTMLElement>, 'children' | 'onChange'>;
