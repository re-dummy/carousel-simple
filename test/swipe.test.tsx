import { afterEach, describe, expect, it } from 'vitest';
import { commands, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

declare module 'vitest/browser' {
  interface BrowserCommands {
    realSwipe: (selector: string, dx: number, kind: 'touch' | 'mouse') => Promise<void>;
  }
}
import { Carousel } from '../src';

const slides = ['A', 'B', 'C'].map((t) => <div key={t}>{t}</div>);
const five = ['A', 'B', 'C', 'D', 'E'].map((t) => <div key={t}>{t}</div>);
const linked = [<a key="a" href="#x" style={{ display: "block", height: 200 }}>A</a>, <div key="b">B</div>, <div key="c">C</div>];

const shown = (el: HTMLElement) =>
  [...el.querySelectorAll<HTMLElement>('[role=group]')].filter((g) => !g.inert).map((g) => g.getAttribute('aria-label'));
const root = (el: HTMLElement) => el.querySelector('section') as HTMLElement;
const viewport = (el: HTMLElement) => el.querySelector('.rcs-viewport') as HTMLElement;
const track = (el: HTMLElement) => el.querySelector('.rcs-track') as HTMLElement;
const wide = (ui: React.ReactNode) => render(<div style={{ width: 600 }}>{ui}</div>);
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Synthetic events: setPointerCapture throws for them, so the hook must tolerate that.
const X = 300;
const Y = 100;
const fire = (target: Element, type: string, dx = 0, dy = 0, buttons = type === 'pointerup' ? 0 : 1) =>
  target.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      pointerId: 1,
      pointerType: 'touch',
      isPrimary: true,
      button: type === 'pointermove' ? -1 : 0,
      buttons,
      clientX: X + dx,
      clientY: Y + dy,
    }),
  );
const drag = async (target: Element, dx: number, dy: number, ms: number) => {
  fire(target, 'pointerdown');
  fire(target, 'pointermove', dx, dy);
  if (ms > 0) await wait(ms);
  fire(target, 'pointerup', dx, dy);
};

afterEach(() => {
  history.replaceState(null, '', location.pathname + location.search);
});

describe('swipe', () => {
  it('a left swipe over 15% width goes next', async () => {
    const { container } = await wide(<Carousel>{slides}</Carousel>);
    expect(getComputedStyle(viewport(container)).touchAction).toBe('pan-y pinch-zoom');
    await drag(viewport(container), -120, 0, 0);
    await expect.poll(() => shown(container)).toEqual(['2 of 3']);
    expect(root(container).hasAttribute('data-dragging')).toBe(false);
  });

  it('the move and the drag release commit together (no jump before the transition)', async () => {
    const { container } = await wide(<Carousel loop={false}>{slides}</Carousel>);
    const seen: string[] = [];
    new MutationObserver((rs) => rs.forEach((r) => seen.push(r.oldValue ?? ''))).observe(track(container), {
      attributeFilter: ['style'],
      attributeOldValue: true,
    });
    await drag(viewport(container), -120, 0, 0);
    await expect.poll(() => shown(container)).toEqual(['2 of 3']);
    seen.push(track(container).getAttribute('style')!);
    expect(seen.filter((v) => /calc\(-1 .*-120px/.test(v))).toEqual([]);
  });

  it('a short slow drag springs back', async () => {
    const { container } = await wide(<Carousel>{slides}</Carousel>);
    const v = viewport(container);
    fire(v, 'pointerdown');
    fire(v, 'pointermove', -40);
    await expect.poll(() => root(container).hasAttribute('data-dragging')).toBe(true);
    expect(getComputedStyle(root(container)).userSelect).toBe('none'); // a mouse drag selects no caption text
    expect(track(container).style.transform).toContain('-40px'); // the track follows the finger
    await wait(500);
    fire(v, 'pointerup', -40);
    await expect.poll(() => root(container).hasAttribute('data-dragging')).toBe(false);
    expect(track(container).style.transform).not.toContain('-40px');
    expect(shown(container)).toEqual(['1 of 3']);
  });

  it('a fast flick goes next', async () => {
    const { container } = await wide(<Carousel>{slides}</Carousel>);
    await drag(viewport(container), -40, 0, 50);
    await expect.poll(() => shown(container)).toEqual(['2 of 3']);
  });

  it('vertical movement never takes over (Review Focus 3)', async () => {
    const { container } = await wide(<Carousel>{slides}</Carousel>);
    const v = viewport(container);
    fire(v, 'pointerdown');
    fire(v, 'pointermove', 10, 60);
    await wait(50);
    expect(root(container).hasAttribute('data-dragging')).toBe(false);
    expect(track(container).style.transform).toContain('+ 0px');
    fire(v, 'pointerup', 10, 60);
    await wait(50);
    expect(shown(container)).toEqual(['1 of 3']);
  });

  it('a click after a drag does not follow the link (Review Focus 4)', async () => {
    const { container } = await wide(<Carousel loop={false}>{linked}</Carousel>);
    const link = container.querySelector('a') as HTMLAnchorElement;
    fire(link, 'pointerdown');
    fire(link, 'pointermove', 40); // past the start edge: resistance 0.3
    await expect.poll(() => track(container).style.transform).toContain('+ 12px');
    await wait(500);
    fire(link, 'pointerup', 40); // springs back
    link.click();
    expect(location.hash).not.toBe('#x');
    expect(shown(container)).toEqual(['1 of 3']);
    link.click(); // the swallow is one-shot
    expect(location.hash).toBe('#x');
  });

  it('a plain click on a link still works (Review Focus 4)', async () => {
    const { container } = await wide(<Carousel loop={false}>{linked}</Carousel>);
    const link = container.querySelector('a') as HTMLAnchorElement;
    await drag(link, 40, 0, 500); // a drag with no click after it
    fire(link, 'pointerdown'); // the next press drops the pending swallow
    fire(link, 'pointerup');
    link.click();
    expect(location.hash).toBe('#x');
  });

  it('the swallow ends with its gesture: a later Enter on the link follows it', async () => {
    const { container } = await wide(<Carousel loop={false}>{linked}</Carousel>);
    const link = container.querySelector('a') as HTMLAnchorElement;
    await drag(link, 40, 0, 500); // a touch drag: no click follows
    await wait(0);
    link.focus();
    await userEvent.keyboard('{Enter}');
    expect(location.hash).toBe('#x');
  });

  it('swipe=false ignores pointers', async () => {
    const { container } = await wide(<Carousel swipe={false}>{slides}</Carousel>);
    const v = viewport(container);
    expect(v.className).not.toContain('touch-pan-y');
    fire(v, 'pointerdown');
    fire(v, 'pointermove', -120);
    await wait(50);
    expect(root(container).hasAttribute('data-dragging')).toBe(false);
    fire(v, 'pointerup', -120);
    await wait(50);
    expect(shown(container)).toEqual(['1 of 3']);
  });

  it('fade does not move the track during the drag', async () => {
    const { container } = await wide(<Carousel effect="fade">{slides}</Carousel>);
    const v = viewport(container);
    fire(v, 'pointerdown');
    fire(v, 'pointermove', -120);
    await expect.poll(() => root(container).hasAttribute('data-dragging')).toBe(true);
    expect(track(container).style.transform).toBe('');
    expect(shown(container)).toEqual(['1 of 3']);
    fire(v, 'pointerup', -120);
    await expect.poll(() => shown(container)).toEqual(['2 of 3']);
    expect(root(container).hasAttribute('data-dragging')).toBe(false);
  });

  it('with perView the threshold is 15% of one slide', async () => {
    const { container } = await wide(<Carousel perView={3}>{five}</Carousel>);
    await drag(viewport(container), -40, 0, 500);
    await expect.poll(() => shown(container)[0]).toBe('2 of 5');
  });

  it('pointercancel springs back and clears data-dragging', async () => {
    const { container } = await wide(<Carousel>{slides}</Carousel>);
    const v = viewport(container);
    fire(v, 'pointerdown');
    fire(v, 'pointermove', -200);
    await expect.poll(() => root(container).hasAttribute('data-dragging')).toBe(true);
    fire(v, 'pointercancel', -200);
    await expect.poll(() => root(container).hasAttribute('data-dragging')).toBe(false);
    expect(shown(container)).toEqual(['1 of 3']);
  });

  it('a swipe during a pending clone jump ends on slide 2', async () => {
    const { container } = await wide(<Carousel startIndex={2} duration={2000}>{slides}</Carousel>);
    (container.querySelector('.rcs-next') as HTMLElement).click(); // onto the clone of slide 1, jump pending
    await expect.poll(() => shown(container)).toEqual(['1 of 3']);
    await drag(viewport(container), -120, 0, 0);
    await expect.poll(() => shown(container)).toEqual(['2 of 3']);
    expect(container.querySelectorAll('[role=group]')[2].hasAttribute('data-active')).toBe(true); // real slide 2, not past the clone
  });

  it('nothing to move: no swipe when every slide fits', async () => {
    const { container } = await wide(<Carousel perView={3}>{slides}</Carousel>);
    const v = viewport(container);
    fire(v, 'pointerdown');
    fire(v, 'pointermove', -120);
    await wait(50);
    expect(root(container).hasAttribute('data-dragging')).toBe(false);
    fire(v, 'pointerup', -120);
  });

  it('a child losing its implicit touch capture does not end the drag', async () => {
    const { container } = await wide(<Carousel>{linked}</Carousel>);
    const link = container.querySelector('a') as HTMLAnchorElement;
    fire(link, 'pointerdown');
    fire(link, 'pointermove', -60);
    fire(link, 'lostpointercapture', -60); // capture moves from the child to the viewport
    fire(link, 'pointermove', -120);
    await expect.poll(() => track(container).style.transform).toContain('-120px');
    fire(link, 'pointerup', -120);
    await expect.poll(() => shown(container)).toEqual(['2 of 3']);
  });

  it('a hover with no button pressed never takes over', async () => {
    const { container } = await wide(<Carousel>{slides}</Carousel>);
    const v = viewport(container);
    fire(v, 'pointerdown'); // released outside the viewport: no pointerup reaches it
    fire(v, 'pointermove', -50, 0, 0);
    await wait(50);
    expect(root(container).hasAttribute('data-dragging')).toBe(false);
    expect(track(container).style.transform).toContain('+ 0px');
    expect(shown(container)).toEqual(['1 of 3']);
  });

  it('blocks the native drag of a link or image', async () => {
    const { container } = await wide(<Carousel>{linked}</Carousel>);
    const e = new DragEvent('dragstart', { bubbles: true, cancelable: true });
    container.querySelector('a')!.dispatchEvent(e);
    expect(e.defaultPrevented).toBe(true);
  });

  for (const kind of ['touch', 'mouse'] as const) {
    it(`a real ${kind} swipe on a link goes next`, async () => {
      const { container } = await wide(<Carousel>{linked}</Carousel>);
      await commands.realSwipe('[role=group]:not([inert]) a', -150, kind);
      await expect.poll(() => shown(container)).toEqual(['2 of 3']);
      expect(root(container).hasAttribute('data-dragging')).toBe(false);
      expect(location.hash).not.toBe('#x');
    });
  }
});
