import { twMerge } from 'tailwind-merge';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Carousel, ImageSlide } from '../src';

const slides = ['A', 'B', 'C'].map((t) => <div key={t}>{t}</div>);
const five = ['A', 'B', 'C', 'D', 'E'].map((t) => <div key={t}>{t}</div>);

const groups = (el: HTMLElement) => [...el.querySelectorAll<HTMLElement>('[role=group]')];
const shown = (el: HTMLElement) => groups(el).filter((g) => !g.inert).map((g) => g.getAttribute('aria-label'));
const button = (name: string) => page.getByRole('button', { name, exact: true });
const stubReduceMotion = () =>
  vi.stubGlobal('matchMedia', (q: string) => ({
    matches: q === '(prefers-reduced-motion: reduce)',
    addEventListener() {},
    removeEventListener() {},
  }));
const durationOf = (container: HTMLElement) => (container.querySelector('section') as HTMLElement).style.getPropertyValue('--rcs-duration');
const wide = (ui: React.ReactNode) => render(<div style={{ width: 600 }}>{ui}</div>);

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Carousel', () => {
  it('renders nothing for 0 slides', async () => {
    const { container } = await render(<Carousel>{null}{false}</Carousel>);
    expect(container.innerHTML).toBe('');
  });

  it('renders 1 slide without arrows, dots or pause', async () => {
    const { container } = await render(<Carousel><div>A</div></Carousel>);
    expect(container.querySelectorAll('button, [role=button]')).toHaveLength(0);
    expect(shown(container)).toEqual(['1 of 1']);
  });

  it('labels root and slides', async () => {
    const { container } = await render(<Carousel>{slides}</Carousel>);
    expect(container.querySelector('section[aria-roledescription=carousel][aria-label=Carousel]')).not.toBeNull();
    const first = container.querySelector('[role=group][aria-label="1 of 3"]');
    expect(first?.getAttribute('aria-roledescription')).toBe('slide');
  });

  it('next/prev move the active slide and update dots', async () => {
    const { container } = await render(<Carousel>{slides}</Carousel>);
    await button('Next slide').click();
    await expect.poll(() => shown(container)).toEqual(['2 of 3']);
    await expect.element(button('Go to slide 2')).toHaveAttribute('aria-current', 'true');
    await expect.element(button('Go to slide 1')).not.toHaveAttribute('aria-current');
    await button('Previous slide').click();
    await expect.poll(() => shown(container)).toEqual(['1 of 3']);
    await expect.element(button('Go to slide 1')).toHaveAttribute('aria-current', 'true');
    await button('Go to slide 3').click();
    await expect.poll(() => shown(container)).toEqual(['3 of 3']);
  });

  it('disables arrows at the ends when loop=false', async () => {
    await render(<Carousel loop={false}>{slides}</Carousel>);
    await expect.element(button('Previous slide')).toBeDisabled();
    await button('Next slide').click();
    await button('Next slide').click();
    await expect.element(button('Next slide')).toBeDisabled();
    await expect.element(button('Previous slide')).toBeEnabled();
  });

  it('loops from last to first through the clone', async () => {
    const { container } = await render(<Carousel startIndex={2}>{slides}</Carousel>);
    const g = groups(container); // [clone of 3, 1, 2, 3, clone of 1]
    expect(g.map((e) => e.getAttribute('aria-label'))).toEqual(['3 of 3', '1 of 3', '2 of 3', '3 of 3', '1 of 3']);
    await button('Next slide').click();
    expect(g[4].inert).toBe(false); // the animation runs onto the clone first
    await expect.poll(() => g[1].inert).toBe(false); // transitionend jumped to the real slide
    expect(g[1].hasAttribute('data-active')).toBe(true);
    expect(shown(container)).toEqual(['1 of 3']);
    const track = container.querySelector<HTMLElement>('.rcs-track')!;
    expect(track.getAnimations()).toHaveLength(0); // the jump back did not animate
    expect(new DOMMatrix(getComputedStyle(track).transform).m41).toBeCloseTo(-track.offsetWidth, 0);
    for (const clone of [g[0], g[4]]) {
      expect(clone.getAttribute('aria-hidden')).toBe('true');
      expect(clone.inert).toBe(true);
    }
  });

  it('double next during the wrap ends on slide 2 (Review Focus 1)', async () => {
    const onChange = vi.fn();
    const { container } = await render(<Carousel startIndex={2} duration={2000} onChange={onChange}>{slides}</Carousel>);
    const g = groups(container);
    await button('Next slide').click();
    expect(g[4].hasAttribute('data-active')).toBe(true); // on the clone, jump still pending
    await button('Next slide').click();
    await expect.poll(() => onChange.mock.calls).toEqual([[0], [1]]);
    expect(onChange).toHaveBeenLastCalledWith(1);
    expect(g[2].hasAttribute('data-active')).toBe(true);
    expect(shown(container)).toEqual(['2 of 3']);
  });

  it('fade stacks slides without clones', async () => {
    const { container } = await render(<Carousel effect="fade">{slides}</Carousel>);
    const g = groups(container);
    expect(g).toHaveLength(3);
    expect(g[0].hasAttribute('data-active')).toBe(true);
    expect(getComputedStyle(g[0]).opacity).toBe('1');
    for (const s of [g[1], g[2]]) {
      expect(s.hasAttribute('data-active')).toBe(false);
      expect(getComputedStyle(s).opacity).toBe('0');
    }
    expect(g[1].getBoundingClientRect().top).toBe(g[0].getBoundingClientRect().top); // one grid cell
    expect(g[1].getBoundingClientRect().left).toBe(g[0].getBoundingClientRect().left);
    await button('Previous slide').click(); // loop without clones
    await expect.poll(() => shown(container)).toEqual(['3 of 3']);
  });

  it('fires onChange only after navigation, not on mount', async () => {
    const onChange = vi.fn();
    await render(<Carousel onChange={onChange}>{slides}</Carousel>);
    expect(onChange).not.toHaveBeenCalled();
    await button('Next slide').click();
    expect(onChange.mock.calls).toEqual([[1]]);
  });

  it('clamps startIndex', async () => {
    const { container } = await render(<Carousel startIndex={9}>{slides}</Carousel>);
    expect(shown(container)).toEqual(['3 of 3']);
  });

  it('uses mergeClassName for conflicting classes', async () => {
    await render(<Carousel classNames={{ arrow: 'bg-red-500' }} mergeClassName={twMerge}>{slides}</Carousel>);
    const cls = button('Next slide').element().className;
    expect(cls).toContain('bg-red-500');
    expect(cls).not.toContain('bg-(--rcs-arrow-bg');
    expect(cls).toContain('text-(--rcs-arrow-fg,white)');
  });

  it('joins classes without mergeClassName', async () => {
    await render(<Carousel classNames={{ arrow: 'bg-red-500' }}>{slides}</Carousel>);
    const cls = button('Next slide').element().className;
    expect(cls).toContain('bg-red-500');
    expect(cls).toContain('bg-(--rcs-arrow-bg,rgb(0_0_0/0.4))');
  });

  it('reduced motion makes the duration 0', async () => {
    vi.stubGlobal('matchMedia', (q: string) => ({
      matches: q === '(prefers-reduced-motion: reduce)',
      addEventListener() {},
      removeEventListener() {},
    }));
    const { container } = await render(<Carousel duration={800}>{slides}</Carousel>);
    expect(container.querySelector('section')!.style.getPropertyValue('--rcs-duration')).toBe('0ms');
  });

  it('sets --rcs-duration always and --rcs-per-view/--rcs-gap only when passed', async () => {
    const { container } = await render(<Carousel>{slides}</Carousel>);
    const root = container.querySelector('section')!;
    expect(root.style.getPropertyValue('--rcs-duration')).toBe('500ms');
    expect(root.style.getPropertyValue('--rcs-per-view')).toBe('');
    expect(root.style.getPropertyValue('--rcs-gap')).toBe('');
  });

  it('styles.css resets only its own buttons and caption paragraphs', async () => {
    const { container } = await render(
      <Carousel>
        <div>
          <button type="button">Own</button>
          <p>Own text</p>
        </div>
        <ImageSlide src="/a.png" alt="A" heading="H" text="T" />
      </Carousel>,
    );
    const css = (sel: string) => getComputedStyle(container.querySelector(sel)!);
    expect(css('[role=group]:not([inert]) button').borderTopWidth).not.toBe('0px');
    expect(css('[role=group]:not([inert]) p').marginTop).not.toBe('0px');
    expect(css('.rcs-next').borderTopWidth).toBe('0px');
    expect(css('.rcs-dot').borderTopWidth).toBe('0px');
    expect(css('.rcs-heading').marginTop).toBe('0px');
    expect(css('.rcs-text').marginTop).toBe('0px');
  });

  describe('slides per view and height', () => {
    it('perView=3 with gap lays out three slides per view', async () => {
      const { container } = await wide(<Carousel perView={3} gap="12px">{five}</Carousel>);
      const real = groups(container).slice(3, 8);
      expect(real.map((g) => g.getAttribute('aria-label'))).toEqual(['1 of 5', '2 of 5', '3 of 5', '4 of 5', '5 of 5']);
      expect(real.map((g) => g.offsetWidth)).toEqual([192, 192, 192, 192, 192]);
      expect(real[1].getBoundingClientRect().left - real[0].getBoundingClientRect().right).toBeCloseTo(12);
      expect(shown(container)).toEqual(['1 of 5', '2 of 5', '3 of 5']);
      expect(real[3].inert).toBe(true);
      expect(real[0].getBoundingClientRect().left).toBeCloseTo(container.querySelector('section')!.getBoundingClientRect().left, 0);
    });

    it('without loop, perView stops at the last full view', async () => {
      const { container } = await wide(<Carousel perView={3} loop={false}>{five}</Carousel>);
      expect(container.querySelectorAll('.rcs-dot')).toHaveLength(3);
      await button('Next slide').click();
      await button('Next slide').click();
      await expect.element(button('Next slide')).toBeDisabled();
      expect(shown(container)).toEqual(['3 of 5', '4 of 5', '5 of 5']);
    });

    it('a fractional perView peeks the next slide', async () => {
      const { container } = await wide(<Carousel perView={1.2}>{five}</Carousel>);
      expect(shown(container)).toEqual(['1 of 5', '2 of 5']);
      expect(groups(container).find((g) => g.getAttribute('aria-label') === '3 of 5')!.inert).toBe(true);
    });

    it('loop with perView clones ceil(perView) slides at each end', async () => {
      const { container } = await wide(<Carousel perView={3}>{five}</Carousel>);
      expect(groups(container)).toHaveLength(11);
      const second = await wide(<Carousel perView={3} startIndex={4}>{five}</Carousel>);
      expect(shown(second.container)).toEqual(['5 of 5', '1 of 5', '2 of 5']);
    });

    it('everything fits: no arrows or dots', async () => {
      const { container } = await wide(<Carousel perView={3}>{slides}</Carousel>);
      expect(container.querySelectorAll('button, [role=button]')).toHaveLength(0);
      expect(groups(container)).toHaveLength(3);
      expect(shown(container)).toEqual(['1 of 3', '2 of 3', '3 of 3']);
    });

    it('follows --rcs-per-view set on the root at runtime (Review Focus 2)', async () => {
      const onChange = vi.fn();
      const { container } = await wide(<Carousel loop={false} startIndex={4} onChange={onChange}>{five}</Carousel>);
      const wrapper = container.firstElementChild as HTMLElement;
      const root = container.querySelector('section')!;
      const track = container.querySelector<HTMLElement>('.rcs-track')!;
      expect(shown(container)).toEqual(['5 of 5']);
      const jumps: Array<string | null> = [];
      new MutationObserver((records) => records.forEach((r) => jumps.push(r.oldValue))).observe(track, {
        attributeFilter: ['data-jumping'],
        attributeOldValue: true,
      });
      root.style.setProperty('--rcs-per-view', '3');
      wrapper.style.width = '601px'; // the observer fires on a size change
      await expect.poll(() => onChange.mock.calls).toEqual([[2]]);
      expect(shown(container)).toEqual(['3 of 5', '4 of 5', '5 of 5']);
      expect(jumps).toEqual([null, 'true']); // data-jumping was added, then removed
      expect(track.getAnimations()).toHaveLength(0); // no transition left running
      expect(new DOMMatrix(getComputedStyle(track).transform).m41).toBeCloseTo((-2 * 601) / 3, 0);
    });

    it('a slide wider than the root does not widen the track (slide and fade)', async () => {
      const big = ['A', 'B', 'C'].map((t) => <div key={t} style={{ width: 1200 }}>{t}</div>);
      for (const effect of ['slide', 'fade'] as const) {
        const { container } = await wide(<Carousel effect={effect}>{big}</Carousel>);
        expect(container.querySelector<HTMLElement>('.rcs-track')!.offsetWidth).toBe(600);
        expect(groups(container).map((g) => g.offsetWidth)).toEqual(groups(container).map(() => 600));
      }
    });

    it('an invalid perView prop counts as 1 in the CSS too', async () => {
      const { container } = await wide(<Carousel perView={0.5}>{five}</Carousel>);
      expect(container.querySelector('section')!.style.getPropertyValue('--rcs-per-view')).toBe('1');
      expect(groups(container)[1].offsetWidth).toBe(600);
      const nan = await wide(<Carousel perView={Number.NaN}>{five}</Carousel>);
      expect(nan.container.querySelector('section')!.style.getPropertyValue('--rcs-per-view')).toBe('1');
    });

    it('mounts without ResizeObserver or matchMedia (jsdom consumers)', async () => {
      vi.stubGlobal('ResizeObserver', undefined);
      vi.stubGlobal('matchMedia', undefined);
      const { container } = await render(<Carousel>{slides}</Carousel>);
      expect(shown(container)).toEqual(['1 of 3']);
    });

    it('fills a root that has a height', async () => {
      const tall = [40, 80, 60].map((h) => <div key={h} style={{ height: h }} />);
      const sized = await render(<Carousel className="h-[300px]">{tall}</Carousel>);
      expect(sized.container.querySelector('section')!.offsetHeight).toBe(300);
      expect(groups(sized.container)[1].offsetHeight).toBe(300);
      const auto = await render(<Carousel>{tall}</Carousel>);
      expect(auto.container.querySelector('section')!.offsetHeight).toBe(80);
      expect(groups(auto.container).map((g) => g.offsetHeight)).toEqual([80, 80, 80, 80, 80]);
      const fade = await render(<Carousel effect="fade" className="h-[300px]">{tall}</Carousel>);
      expect(groups(fade.container)[0].offsetHeight).toBe(300);
    });

    it('fills a sized root when the content is taller', async () => {
      const src = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="100" height="900"><rect width="100" height="900"/></svg>')}`;
      const { container } = await render(
        <Carousel className="h-[300px]">
          <ImageSlide src={src} alt="tall" heading="Caption" />
          <div style={{ height: 900 }} />
        </Carousel>,
      );
      const root = container.querySelector('section')!;
      expect(root.offsetHeight).toBe(300);
      expect(groups(container)[1].offsetHeight).toBe(300);
      expect(container.querySelector('img')!.offsetHeight).toBe(300);
      const cap = container.querySelector('.rcs-caption')!.getBoundingClientRect();
      expect(cap.bottom).toBeLessThanOrEqual(root.getBoundingClientRect().bottom);
    });

    it('fills a sized root when the content is taller (fade)', async () => {
      const src = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="100" height="900"><rect width="100" height="900"/></svg>')}`;
      const { container } = await render(
        <Carousel effect="fade" className="h-[300px]">
          <ImageSlide src={src} alt="tall" heading="Caption" />
          <div style={{ height: 900 }} />
        </Carousel>,
      );
      const root = container.querySelector('section')!;
      expect(root.offsetHeight).toBe(300);
      expect(groups(container)[0].offsetHeight).toBe(300);
      expect(container.querySelector('img')!.offsetHeight).toBe(300);
      const cap = container.querySelector('.rcs-caption')!.getBoundingClientRect();
      expect(cap.bottom).toBeLessThanOrEqual(root.getBoundingClientRect().bottom);
    });
  });
});

describe('reduced motion', () => {
  it('cuts transitions and stops autoplay by default', async () => {
    stubReduceMotion();
    const { container } = await render(<Carousel autoplay={5000} duration={800}>{slides}</Carousel>);
    expect(durationOf(container)).toBe('0ms');
    expect(container.querySelector('.rcs-pause')).toBeNull();
  });

  it('reducedMotion={false} ignores the setting: animates and autoplays', async () => {
    stubReduceMotion();
    const { container } = await render(<Carousel autoplay={{ delay: 5000, pauseButton: true }} duration={800} reducedMotion={false}>{slides}</Carousel>);
    expect(durationOf(container)).toBe('800ms');
    await expect.element(button('Pause slideshow')).toBeInTheDocument();
  });

  it('{ transitions: false } animates but keeps autoplay off', async () => {
    stubReduceMotion();
    const { container } = await render(<Carousel autoplay={5000} duration={800} reducedMotion={{ transitions: false }}>{slides}</Carousel>);
    expect(durationOf(container)).toBe('800ms');
    expect(container.querySelector('.rcs-pause')).toBeNull();
  });

  it("{ autoplay: 'allow' } rotates but keeps transitions instant", async () => {
    stubReduceMotion();
    const { container } = await render(<Carousel autoplay={{ delay: 5000, pauseButton: true }} reducedMotion={{ autoplay: 'allow' }}>{slides}</Carousel>);
    expect(durationOf(container)).toBe('0ms');
    await expect.element(button('Pause slideshow')).toBeInTheDocument();
  });

  it('autoplay.reducedMotion wins over reducedMotion.autoplay', async () => {
    stubReduceMotion();
    const { container } = await render(
      <Carousel autoplay={{ delay: 5000, reducedMotion: 'respect' }} reducedMotion={{ autoplay: 'allow' }}>{slides}</Carousel>,
    );
    expect(container.querySelector('.rcs-pause')).toBeNull();
  });
});
