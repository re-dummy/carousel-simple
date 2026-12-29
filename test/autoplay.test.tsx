import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Carousel } from '../src';

const slides = ['A', 'B', 'C'].map((t) => <div key={t}>{t}</div>);

const groups = (el: HTMLElement) => [...el.querySelectorAll<HTMLElement>('[role=group]')];
const shown = (el: HTMLElement) => groups(el).filter((g) => !g.inert).map((g) => g.getAttribute('aria-label'));
const root = (el: HTMLElement) => el.querySelector('section') as HTMLElement;
const track = (el: HTMLElement) => el.querySelector('.rcs-track') as HTMLElement;
const live = (el: HTMLElement) => track(el).getAttribute('aria-live'); // 'off' exactly while the timer runs
const button = (name: string) => page.getByRole('button', { name, exact: true });
// a DOM click: a real one would also hover the root and focus the button, which hold autoplay
const click = (name: string) => button(name).element().dispatchEvent(new MouseEvent('click', { bubbles: true }));
// Chromium can send pointerenter when a carousel mounts under a stationary cursor.
// Park it below the fixtures so only deliberate mouse input holds autoplay.
const leaveCarousel = () => userEvent.pointer({ coords: { x: 1, y: window.innerHeight - 1 } });
const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r())); // lets React flush an event's update
const stubReduceMotion = () =>
  vi.stubGlobal('matchMedia', (q: string) => ({
    matches: q === '(prefers-reduced-motion: reduce)',
    addEventListener() {},
    removeEventListener() {},
  }));

// Flush timer and visibility effects before the next exact clock advance.
// expect.poll would also advance the fake clock by its polling interval.
const flush = async (update: () => void | Promise<void>) => {
  const g = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
  const previous = g.IS_REACT_ACT_ENVIRONMENT;
  g.IS_REACT_ACT_ENVIRONMENT = true;
  try {
    await act(async () => { await update(); });
  } finally {
    g.IS_REACT_ACT_ENVIRONMENT = previous;
  }
};
const advance = (ms: number) => flush(() => { vi.advanceTimersByTime(ms); });
const setHidden = (hidden: boolean) =>
  flush(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
    document.dispatchEvent(new Event('visibilitychange'));
  });

beforeEach(async () => {
  await leaveCarousel();
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  delete (document as { hidden?: boolean }).hidden; // back to the prototype getter
});

describe('autoplay', () => {
  it('advances every delay', async () => {
    const { container } = await render(<Carousel autoplay={5000}>{slides}</Carousel>);
    await advance(4999);
    expect(shown(container)).toEqual(['1 of 3']);
    await advance(1);
    expect(shown(container)).toEqual(['2 of 3']);
    await advance(5000);
    expect(shown(container)).toEqual(['3 of 3']);
  });

  it('is off and has no button by default', async () => {
    const { container } = await render(<Carousel>{slides}</Carousel>);
    await advance(20000);
    expect(shown(container)).toEqual(['1 of 3']);
    expect(container.querySelector('.rcs-pause')).toBeNull();
    expect(live(container)).toBe('polite');
  });

  it('the boolean form rotates every 5 s with a pause button', async () => {
    const { container } = await render(<Carousel autoplay>{slides}</Carousel>);
    await expect.element(button('Pause slideshow')).toBeInTheDocument();
    await advance(4999);
    expect(shown(container)).toEqual(['1 of 3']);
    await advance(1);
    expect(shown(container)).toEqual(['2 of 3']);
  });

  it('every form shows the button unless pauseButton is false', async () => {
    const byNumber = await render(<Carousel autoplay={5000}>{slides}</Carousel>);
    expect(byNumber.container.querySelector('.rcs-pause')).not.toBeNull();
    const byObject = await render(<Carousel autoplay={{ delay: 5000 }}>{slides}</Carousel>);
    expect(byObject.container.querySelector('.rcs-pause')).not.toBeNull();
    const hidden = await render(<Carousel autoplay={{ delay: 5000, pauseButton: false }}>{slides}</Carousel>);
    expect(hidden.container.querySelector('.rcs-pause')).toBeNull();
  });

  it("'on-demand' keeps its play button even with pauseButton: false", async () => {
    stubReduceMotion();
    await render(<Carousel autoplay={{ delay: 5000, reducedMotion: 'on-demand', pauseButton: false }}>{slides}</Carousel>);
    await expect.element(button('Play slideshow')).toBeInTheDocument(); // otherwise rotation could never start
  });

  it('the button pauses and plays', async () => {
    const { container } = await render(<Carousel autoplay={{ delay: 5000, pauseButton: true }}>{slides}</Carousel>);
    const btn = button('Pause slideshow');
    await expect.element(btn).toHaveAttribute('type', 'button');
    expect(btn.element().className).toContain('rcs-pause');
    click('Pause slideshow');
    await expect.element(button('Play slideshow')).toBeInTheDocument();
    await advance(10000);
    expect(shown(container)).toEqual(['1 of 3']);
    click('Play slideshow');
    await expect.element(button('Pause slideshow')).toBeInTheDocument();
    await expect.poll(() => live(container)).toBe('off');
    await advance(5000);
    expect(shown(container)).toEqual(['2 of 3']);
  });

  it('user navigation pauses and the button shows play', async () => {
    const { container } = await render(<Carousel autoplay={{ delay: 5000, pauseButton: true }}>{slides}</Carousel>);
    click('Next slide');
    await expect.element(button('Play slideshow')).toBeInTheDocument();
    await advance(10000);
    expect(shown(container)).toEqual(['2 of 3']);
  });

  it('hover holds, leaving resumes', async () => {
    const { container } = await render(<Carousel autoplay={{ delay: 5000, pauseButton: true }}>{slides}</Carousel>);
    root(container).dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'touch' })); // touch does not hold
    await advance(5000);
    expect(shown(container)).toEqual(['2 of 3']);
    await flush(() => userEvent.pointer({ target: root(container) }));
    await expect.poll(() => live(container)).toBe('polite');
    await advance(6000);
    expect(shown(container)).toEqual(['2 of 3']);
    await expect.element(button('Pause slideshow')).toBeInTheDocument(); // held, not paused
    await flush(leaveCarousel);
    await expect.poll(() => live(container)).toBe('off');
    await advance(5000);
    expect(shown(container)).toEqual(['3 of 3']);
  });

  it('keyboard focus inside holds', async () => {
    const { container } = await render(<Carousel autoplay={5000}>{slides}</Carousel>);
    root(container).focus({ focusVisible: true });
    await expect.poll(() => live(container)).toBe('polite');
    await advance(6000);
    expect(shown(container)).toEqual(['1 of 3']);
    button('Next slide').element().focus({ focusVisible: true }); // focus moves inside: still held
    await advance(6000);
    expect(shown(container)).toEqual(['1 of 3']);
    (document.activeElement as HTMLElement).blur();
    await expect.poll(() => live(container)).toBe('off');
    await advance(5000);
    expect(shown(container)).toEqual(['2 of 3']);
  });

  it('keyboard focus on a slide link holds (Tab)', async () => {
    const links = ['A', 'B', 'C'].map((t) => <a key={t} href={`#${t}`}>{t}</a>);
    const { container } = await render(<Carousel autoplay={5000} arrows={false} dots={false}>{links}</Carousel>);
    root(container).focus({ focusVisible: true });
    await userEvent.tab(); // real keyboard: from the root to the first slide's link
    expect(document.activeElement).toBe(container.querySelector('a[href="#A"]'));
    await expect.poll(() => live(container)).toBe('polite');
    await advance(6000);
    expect(shown(container)).toEqual(['1 of 3']);
  });

  it('a pointer-focused root does not hold (tap on a phone)', async () => {
    const { container } = await render(<Carousel autoplay={5000}>{slides}</Carousel>);
    root(container).focus({ focusVisible: false });
    expect(document.activeElement).toBe(root(container));
    await frame();
    expect(live(container)).toBe('off');
    await advance(5000);
    expect(shown(container)).toEqual(['2 of 3']);
  });

  it('pressing Play with the keyboard starts rotation while the button keeps focus', async () => {
    const { container } = await render(<Carousel autoplay={{ delay: 5000, pauseButton: true }}>{slides}</Carousel>);
    click('Pause slideshow');
    await expect.element(button('Play slideshow')).toBeInTheDocument();
    button('Play slideshow').element().focus({ focusVisible: true });
    await userEvent.keyboard('{Enter}');
    await expect.element(button('Pause slideshow')).toHaveFocus();
    await frame();
    expect(live(container)).toBe('off');
    await advance(5000);
    expect(shown(container)).toEqual(['2 of 3']);
  });

  it('drag holds', async () => {
    const { container } = await render(<Carousel autoplay={5000}>{slides}</Carousel>);
    const vp = container.querySelector('.rcs-viewport') as HTMLElement;
    const at = (type: string, x: number) =>
      vp.dispatchEvent(new PointerEvent(type, { pointerId: 1, isPrimary: true, button: 0, buttons: 1, clientX: x, clientY: 10, bubbles: true }));
    at('pointerdown', 300);
    at('pointermove', 280);
    await expect.poll(() => root(container).hasAttribute('data-dragging')).toBe(true);
    await advance(6000);
    expect(shown(container)).toEqual(['1 of 3']);
    vp.dispatchEvent(new PointerEvent('pointercancel', { pointerId: 1, bubbles: true }));
    await expect.poll(() => root(container).hasAttribute('data-dragging')).toBe(false);
    await expect.poll(() => live(container)).toBe('off');
    await advance(5000);
    expect(shown(container)).toEqual(['2 of 3']);
  });

  it('reduced motion disables autoplay and hides the button', async () => {
    stubReduceMotion();
    const { container } = await render(<Carousel autoplay={5000}>{slides}</Carousel>);
    await advance(20000);
    expect(shown(container)).toEqual(['1 of 3']);
    expect(container.querySelector('.rcs-pause')).toBeNull();
    expect(live(container)).toBe('polite');
  });

  it("'allow' rotates under reduced motion with instant transitions", async () => {
    stubReduceMotion();
    const { container } = await render(<Carousel autoplay={{ delay: 5000, reducedMotion: 'allow', pauseButton: true }}>{slides}</Carousel>);
    expect(root(container).style.getPropertyValue('--rcs-duration')).toBe('0ms');
    await expect.element(button('Pause slideshow')).toBeInTheDocument();
    await expect.poll(() => live(container)).toBe('off'); // running, so the live region is quiet
    await advance(5000);
    expect(shown(container)).toEqual(['2 of 3']);
  });

  it("'on-demand' waits for play under reduced motion", async () => {
    stubReduceMotion();
    const { container } = await render(<Carousel autoplay={{ delay: 5000, reducedMotion: 'on-demand', pauseButton: true }}>{slides}</Carousel>);
    await expect.element(button('Play slideshow')).toBeInTheDocument();
    expect(live(container)).toBe('polite');
    await advance(10000);
    expect(shown(container)).toEqual(['1 of 3']); // held until the user asks for it
    click('Play slideshow');
    await expect.element(button('Pause slideshow')).toBeInTheDocument();
    await expect.poll(() => live(container)).toBe('off');
    await advance(5000);
    expect(shown(container)).toEqual(['2 of 3']);
  });

  it("'on-demand' rotates on its own without reduced motion", async () => {
    const { container } = await render(<Carousel autoplay={{ delay: 5000, reducedMotion: 'on-demand', pauseButton: true }}>{slides}</Carousel>);
    await expect.element(button('Pause slideshow')).toBeInTheDocument(); // not paused up front
    await advance(5000);
    expect(shown(container)).toEqual(['2 of 3']);
  });

  it('is off when every slide fits', async () => {
    const { container } = await render(<Carousel autoplay={5000} perView={3}>{slides}</Carousel>);
    await advance(20000);
    expect(container.querySelector('.rcs-pause')).toBeNull();
    expect(live(container)).toBe('polite');
  });

  it('stops at the last slide without loop', async () => {
    const { container } = await render(<Carousel autoplay={{ delay: 5000, pauseButton: true }} loop={false}>{slides}</Carousel>);
    await advance(5000);
    await advance(5000);
    expect(shown(container)).toEqual(['3 of 3']);
    await advance(20000);
    expect(shown(container)).toEqual(['3 of 3']); // no wrap
    await expect.element(button('Pause slideshow')).toBeInTheDocument();
  });

  it('hidden tab: no burst on return (Review Focus 5)', async () => {
    const onChange = vi.fn();
    // a 20 s transition cannot end during the test, so only the fallback timer can settle the clone
    const { container } = await render(
      <Carousel autoplay={5000} duration={20000} startIndex={2} onChange={onChange}>{slides}</Carousel>,
    );
    const g = groups(container); // [clone of 3, 1, 2, 3, clone of 1]
    await advance(5000);
    expect(g[4].hasAttribute('data-active')).toBe(true); // moving onto the clone; the fallback is due in 20050
    await setHidden(true); // and no transitionend fires in a hidden tab
    expect(live(container)).toBe('polite');
    await advance(20049);
    expect(g[4].hasAttribute('data-active')).toBe(true);
    await advance(1);
    expect(g[1].hasAttribute('data-active')).toBe(true); // the fallback timer (duration + 50) settled it
    await advance(9950); // 30 s hidden in all
    expect(onChange.mock.calls).toEqual([[0]]);
    await setHidden(false);
    expect(live(container)).toBe('off');
    await advance(4999);
    expect(onChange.mock.calls).toEqual([[0]]);
    await advance(1);
    expect(onChange.mock.calls).toEqual([[0], [1]]); // exactly one change
    expect(shown(container)).toEqual(['2 of 3']);
  });

  it('aria-live is off while running, polite when paused', async () => {
    const { container } = await render(<Carousel autoplay={{ delay: 5000, pauseButton: true }}>{slides}</Carousel>);
    expect(live(container)).toBe('off');
    click('Pause slideshow');
    await expect.poll(() => live(container)).toBe('polite');
  });
});
