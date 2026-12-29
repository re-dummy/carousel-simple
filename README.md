<p align="center"><img src="https://raw.githubusercontent.com/re-dummy/carousel-simple/main/assets/logo.png" alt="Real-dummy logo" width="120" height="120"></p>

# @re-dummy/carousel-simple

A small, accessible React carousel. It is styled with Tailwind utilities that ship pre-built, so it works with or without Tailwind in your app. About 4.2 KB gzip, no runtime dependencies.

Requires React 19 and, for TypeScript users, TypeScript 5.0 or newer (the `Carousel` generic uses a `const` type parameter). ESM only.

## Install

```sh
npm install @re-dummy/carousel-simple
```

## Styles

Pick one.

**Tailwind v4 in your app.** Add one line to your main CSS, after `@import "tailwindcss";`. It tells Tailwind to scan the library for its classes.

```css
@import "tailwindcss";
@import "@re-dummy/carousel-simple/tailwind.css";
```

**No Tailwind (or you prefer plain CSS).** Import the pre-built stylesheet once. It contains only the utilities the carousel itself uses (nothing from your app) and no preflight/reset. The pause button sits in the top-left corner.

```ts
import '@re-dummy/carousel-simple/styles.css';
```

## Usage

```tsx
import { Carousel, ImageSlide } from '@re-dummy/carousel-simple';

<Carousel className="h-80" autoplay>
  <ImageSlide src="/a.jpg" alt="A" heading="Title" text="Caption" />
  <ImageSlide src="/b.jpg" alt="B" />
</Carousel>
```

### Slide sources

- `children`: each child is one slide. `null` and `false` are skipped.
- `slides` + `renderSlide`: data items rendered by `renderSlide(item, index)`. Without `renderSlide`, an item is spread into `<ImageSlide />`. `renderSlide` is required (by the types) when the items are not `SlideData`. An item's `key` property is its React key, else `s${index}`.

Order: `slides` items render first, then `children`.

## Props

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `children` | `ReactNode` | | One slide per child |
| `slides` | `readonly T[]` | | Rendered before `children` |
| `renderSlide` | `(slide, index) => ReactNode` | `<ImageSlide {...slide} />` | Required if `T` is not `SlideData` |
| `perView` | `number` (>= 1, fractions allowed) | `1` | Slides per view |
| `gap` | CSS length | `'0px'` | Space between slides |
| `effect` | `'slide' \| 'fade'` | `'slide'` | `fade` ignores `perView` and `gap` |
| `duration` | `number` (ms) | `500` | Transition length |
| `loop` | `boolean` | `true` | |
| `autoplay` | `boolean \| number \| { delay, pauseButton, reducedMotion }` | `false` | `true` = every 5 s; a number = the delay. Shows a play/pause button. See below |
| `reducedMotion` | `false \| { transitions?, autoplay? }` | | What `prefers-reduced-motion` does here; `false` ignores it. See below |
| `swipe` | `boolean` | `true` | Touch, pen and mouse |
| `keyboard` | `boolean` | `true` | Left/Right arrows when focused |
| `arrows` | `boolean` | `true` | |
| `dots` | `boolean` | `true` | |
| `startIndex` | `number` | `0` | |
| `onChange` | `(index) => void` | | After the active slide changes, never on first render |
| `prevIcon`, `nextIcon` | `ReactNode` | chevrons | |
| `className` | `string` | | Root classes |
| `classNames` | `Partial<Record<Slot, string>>` | | See below |
| `mergeClassName` | `(...classes) => string` | plain join | See below |
| `labels` | `Partial<Labels>` | English | See Accessibility |

Other `<section>` attributes (`id`, `style`, `onKeyDown`, ...) go to the root, except `aria-label` and `tabIndex`: the carousel sets those itself. Name it with `labels.carousel`; `keyboard={false}` removes the `tabIndex`.

### `ImageSlide`

`src` and `alt` are required. Optional: `heading`, `text` (caption), `href` (wraps the slide in `<a>`), `fit` (`'cover'` default, or `'contain'`), `loading` (`'lazy'` default), `className`, `imageClassName`, `captionClassName`.

`className` goes on the slide box. `style`, event handlers and every other `<img>` attribute go on the `<img>`. Classes are joined plainly, so if you pass a class that conflicts with a default one (for example `object-contain`), run it through your own merge function first.

### Autoplay and reduced motion

Three forms:

```tsx
<Carousel autoplay />                                         // every 5 s, with a play/pause button
<Carousel autoplay={3000} />                                  // every 3 s, with the button
<Carousel autoplay={{ delay: 3000, pauseButton: false }} />   // every 3 s, no button
```

`true` is the standard rotation (5 s); a number sets the delay; the object adds `pauseButton` and the reduced-motion policy. **The button is on in every form**, because WCAG 2.2.2 expects a way to pause anything that rotates for more than 5 s. Hide it with `pauseButton: false` only when the carousel is decorative and not reachable by keyboard.

Rotation is held on hover, on keyboard focus inside, while the tab is hidden and during a drag; any manual move (arrows, dots, keys, swipe) stops it until play is pressed.

The carousel never animates under `prefers-reduced-motion: reduce` — transitions become instant cuts. Whether it still rotates is the `reducedMotion` policy:

| Policy | Under reduced motion |
| --- | --- |
| `'respect'` (default) | Autoplay off, no button |
| `'allow'` | Rotates with instant cuts; the play/pause button stays, so auto-updating content still meets WCAG 2.2.2 |
| `'on-demand'` | Starts paused with a play button (shown even with `pauseButton: false`); rotation starts only when the user presses it |

```tsx
<Carousel autoplay={{ delay: 3000, reducedMotion: 'allow' }}>
```

The policy also reacts to the setting changing while mounted: switching to `'on-demand'` holds rotation until the next play, it never stops a running carousel mid-slide.

### `reducedMotion`

The carousel's own answer to the setting. Leave it out to respect it, or opt out per carousel when the motion is the point (a hero, a demo, a marketing page):

```tsx
<Carousel effect="fade" duration={800} reducedMotion={false} />   // ignores the setting: animates and autoplays
<Carousel reducedMotion={{ transitions: false }} />               // animates, autoplay still off
<Carousel reducedMotion={{ autoplay: 'allow' }} />                // rotates, transitions still instant
```

`reducedMotion={false}` is the same as `{ transitions: false, autoplay: 'allow' }`. An `autoplay.reducedMotion` value wins over `reducedMotion.autoplay`.

## Slides per view

Two ways, both ending in the same CSS variables:

```tsx
// props
<Carousel perView={3} gap="1rem" slides={cards} />

// CSS variables, per breakpoint (Tailwind)
<Carousel className="[--rcs-per-view:1.2] md:[--rcs-per-view:3] [--rcs-gap:1rem]" slides={cards} />
```

Use either the prop or the class for a given variable, not both: on a Tailwind build with the `important` option the class wins over the prop's inline value, and without it the inline value wins. In an `important` build, use the CSS-variable form only.

The carousel moves one slide per step. In slide mode every slide that overlaps the visible window is interactive; the others are `inert` and `aria-hidden`.

## Filling a sized wrapper

The carousel has no intrinsic height of its own beyond its slides. Give the root a height (`className="h-80"`, `h-dvh`, or `style={{ height: '20rem' }}`) and the slides and `ImageSlide` images fill it.

## `classNames` and `mergeClassName`

`classNames` slots: `viewport`, `track`, `slide`, `arrow`, `prev`, `next`, `dots`, `dot`, `dotActive`, `pause`.

Your classes are added after the defaults. By default classes are joined as strings, so a conflicting utility (say `bg-red-500` against the default arrow background) is decided by CSS order, not by who comes last. To make yours win, pass a merge function:

```tsx
import { twMerge } from 'tailwind-merge';

<Carousel mergeClassName={twMerge} classNames={{ arrow: 'bg-red-500' }} />
```

## CSS variables

Set on the root element (`className` or `style`). All are optional. With `styles.css`, the root defines its own defaults, so values set on an ancestor are not inherited. With the Tailwind import there are no root defaults (the fallbacks sit in the utilities), so values set on an ancestor apply. `--rcs-duration` is always set on the root from `duration`, so an ancestor value never reaches it.

| Variable | Default | Use |
| --- | --- | --- |
| `--rcs-arrow-bg` | `rgb(0 0 0 / 0.4)` | Arrow and pause button background |
| `--rcs-arrow-fg` | `white` | Arrow and pause button icon |
| `--rcs-dot` | `rgb(255 255 255 / 0.5)` | Inactive dot |
| `--rcs-dot-active` | `white` | Active dot |
| `--rcs-focus` | `currentColor` | Focus outline colour |
| `--rcs-duration` | `500ms` | Transition length (set by `duration`) |
| `--rcs-per-view` | `1` | Slides per view (set by `perView`) |
| `--rcs-gap` | `0px` | Space between slides (set by `gap`) |

## Accessibility

- The root is a `<section>` with `aria-roledescription="carousel"` and an accessible name; each slide is a `group` named "n of total".
- Arrows and dots are real buttons; the active dot has `aria-current`. Focus is outlined with `--rcs-focus`.
- Left/Right arrows move the carousel when it has focus.
- The track is a live region (`polite`), but switches to `off` while autoplay runs.
- Autoplay holds rotation on hover, on keyboard focus, while the tab is hidden and during a drag. Transitions are instant under `prefers-reduced-motion`, and autoplay then follows `autoplay.reducedMotion` (`'respect'` by default). Any manual interaction stops rotation until play is pressed.
- Autoplay always shows a play/pause button (WCAG 2.2.2 asks for pause, stop or hide for content that moves for more than 5 s). `pauseButton: false` hides it for decorative carousels; `'on-demand'` keeps it, since rotation starts there only from Play.
- Slides outside the visible window are `inert` and `aria-hidden`.
- All text is in `labels` (`carousel`, `prev`, `next`, `slide(n, total)`, `goTo(n)`, `pause`, `play`); pass translations for non-English pages.

## Limitations

- Looping clones slides, so a stateful child (a form, a video) is duplicated. Use `loop={false}` for those.
- In a Tailwind build that uses `important`, a utility class beats the carousel's inline `perView`/`gap` values (see Slides per view).
- React 19 only.
- One slide per step.
- Tested in Chromium only (automated browser tests); other browsers are not verified.
- Without Tailwind's preflight, `styles.css` only resets the border of the carousel's own buttons and the margin of the `ImageSlide` caption paragraphs; your own slide content and the rest of your page are left alone.

## Demo

`npm run demo` serves two pages from `demo/`: one with Tailwind, one using only `styles.css`.

`demo/tsconfig.json` exists separately from the root one because the demo needs `vite/client` types (CSS and SVG imports) and the library build must not see them. `npm run typecheck` checks both. `.vscode/settings.json` opens `.css` files in Tailwind's language mode, so the built-in CSS service does not flag `@source`, `@theme` or `theme(inline)`.

## License

MIT
