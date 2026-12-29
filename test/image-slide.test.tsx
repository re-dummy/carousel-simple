import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-react';
import { Carousel, ImageSlide } from '../src';

const group = (el: HTMLElement, label: string) => el.querySelector<HTMLElement>(`[role=group][aria-label="${label}"]`);

describe('ImageSlide', () => {
  it('renders img with alt, lazy loading and draggable=false', async () => {
    const { container } = await render(<ImageSlide src="/a.png" alt="Office" />);
    const img = container.querySelector('img')!;
    expect(img.alt).toBe('Office');
    expect(img.getAttribute('src')).toBe('/a.png');
    expect(img.getAttribute('loading')).toBe('lazy');
    expect(img.getAttribute('draggable')).toBe('false');
  });

  it('caller loading="eager" and fetchPriority="high" pass through', async () => {
    const { container } = await render(<ImageSlide src="/a.png" alt="A" loading="eager" fetchPriority="high" />);
    const img = container.querySelector('img')!;
    expect(img.getAttribute('loading')).toBe('eager');
    expect(img.getAttribute('fetchpriority')).toBe('high');
  });

  it('no caption element without heading/text', async () => {
    const { container } = await render(<ImageSlide src="/a.png" alt="A" />);
    expect(container.querySelector('.rcs-caption')).toBeNull();
    expect(container.querySelector('p')).toBeNull();

    const { container: c2 } = await render(<ImageSlide src="/a.png" alt="A" heading="Consulting" text="Survey" />);
    expect(c2.querySelector('.rcs-caption')).not.toBeNull();
    expect(c2.querySelector('p.rcs-heading')?.textContent).toBe('Consulting');
    expect(c2.querySelector('p.rcs-text')?.textContent).toBe('Survey');
    expect(c2.querySelector('h1,h2,h3,h4,h5,h6')).toBeNull();
  });

  it('href wraps the slide in a link', async () => {
    const { container } = await render(<ImageSlide src="/a.png" alt="A" href="/about" className="my-box" />);
    const a = container.querySelector('a.rcs-link')!;
    expect(a.getAttribute('href')).toBe('/about');
    expect(a.classList).toContain('my-box');
    expect(a.querySelector('img')).not.toBeNull();
  });

  it('fit="contain" sets object-contain; default is object-cover', async () => {
    const { container } = await render(<ImageSlide src="/a.png" alt="A" imageClassName="my-img" />);
    const img = container.querySelector('img')!;
    expect(img.classList).toContain('object-cover');
    expect(img.classList).toContain('my-img');

    const { container: c2 } = await render(<ImageSlide src="/a.png" alt="A" fit="contain" />);
    expect(c2.querySelector('img')!.classList).toContain('object-contain');
    expect(c2.querySelector('img')!.classList).not.toContain('object-cover');
  });

  it('fills a sized carousel', async () => {
    const { container } = await render(
      <div style={{ width: 600 }}>
        <Carousel className="h-[300px]">
          <ImageSlide src="/a.png" alt="A" />
          <ImageSlide src="/b.png" alt="B" />
        </Carousel>
      </div>,
    );
    const img = container.querySelector('img')!;
    expect(img.offsetHeight).toBe(300);
    expect(img.offsetWidth).toBe(600);
  });

  it('works as a Carousel child next to a custom slide', async () => {
    const { container } = await render(
      <Carousel>
        <ImageSlide src="/a.png" alt="A" />
        <div>Custom</div>
      </Carousel>,
    );
    expect(group(container, '1 of 2')?.querySelector('img')?.alt).toBe('A');
    expect(group(container, '2 of 2')?.textContent).toBe('Custom');
  });

  it('slides prop renders ImageSlides', async () => {
    const { container } = await render(
      <Carousel
        slides={[
          { src: '/a.png', alt: 'A' },
          { src: '/b.png', alt: 'B' },
        ]}
      />,
    );
    expect(group(container, '1 of 2')?.querySelector('img')?.alt).toBe('A');
    expect(group(container, '2 of 2')?.querySelector('img')?.alt).toBe('B');
  });

  it('slides come before children', async () => {
    const { container } = await render(
      <Carousel
        slides={[
          { src: '/a.png', alt: 'A', key: 'a' },
          { src: '/b.png', alt: 'B' },
        ]}
      >
        <div>C</div>
      </Carousel>,
    );
    expect(group(container, '1 of 3')?.querySelector('img')?.alt).toBe('A');
    expect(group(container, '2 of 3')?.querySelector('img')?.alt).toBe('B');
    expect(group(container, '3 of 3')?.textContent).toBe('C');
    // key is used for React, not passed to the img
    expect(group(container, '1 of 3')?.querySelector('img')?.hasAttribute('key')).toBe(false);
  });

  it('renderSlide renders custom data', async () => {
    const { container } = await render(<Carousel slides={[{ title: 'X' }]} renderSlide={(s) => <h3>{s.title}</h3>} />);
    expect(group(container, '1 of 1')?.querySelector('h3')?.textContent).toBe('X');
  });

  it('a type error without renderSlide for non-ImageSlide data', () => {
    // npm run typecheck fails if this line stops being an error
    // @ts-expect-error renderSlide is required when items are not ImageSlide props
    const el = <Carousel slides={[{ title: 'X' }]} />;
    expect(el).toBeTruthy();
  });

  it('inline ImageSlide literals need no renderSlide', () => {
    // npm run typecheck fails if literal props widen and make renderSlide required
    const fit = <Carousel slides={[{ src: '/a.png', alt: 'A', fit: 'contain' }]} />;
    const eager = <Carousel slides={[{ src: '/a.png', alt: 'A', loading: 'eager', fetchPriority: 'high' }]} />;
    expect(fit).toBeTruthy();
    expect(eager).toBeTruthy();
  });

  it('a type error for children (img is a void element)', () => {
    // npm run typecheck fails if this line stops being an error
    // @ts-expect-error ImageSlide takes no children
    const el = <ImageSlide src="/a.png" alt="A">x</ImageSlide>;
    expect(el).toBeTruthy();
  });
});
