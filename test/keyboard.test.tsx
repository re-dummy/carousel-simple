import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Carousel } from '../src';

const slides = ['A', 'B', 'C'].map((t) => <div key={t}>{t}</div>);
const shown = (el: HTMLElement) =>
  [...el.querySelectorAll<HTMLElement>('[role=group]')].filter((g) => !g.inert).map((g) => g.getAttribute('aria-label'));
const root = (el: HTMLElement) => el.querySelector('section') as HTMLElement;

describe('keyboard', () => {
  it('ArrowRight on the focused root goes to the next slide', async () => {
    const { container } = await render(<Carousel>{slides}</Carousel>);
    root(container).focus();
    await userEvent.keyboard('{ArrowRight}');
    await expect.poll(() => shown(container)).toEqual(['2 of 3']);
    expect(root(container).tabIndex).toBe(0);
    expect(root(container).className).toContain('focus-visible:outline-2');
  });

  it('ArrowLeft from a focused arrow button goes back', async () => {
    const { container } = await render(<Carousel>{slides}</Carousel>);
    const next = page.getByRole('button', { name: 'Next slide', exact: true });
    await next.click();
    await expect.poll(() => shown(container)).toEqual(['2 of 3']);
    await userEvent.keyboard('{ArrowLeft}');
    await expect.poll(() => shown(container)).toEqual(['1 of 3']);
  });

  it('ignores keys typed into an input inside a slide', async () => {
    const { container } = await render(
      <Carousel>
        {[<div key="a"><input aria-label="field" /></div>, <div key="b">B</div>, <div key="c">C</div>]}
      </Carousel>,
    );
    (container.querySelector('input') as HTMLInputElement).focus();
    await userEvent.keyboard('{ArrowRight}');
    await new Promise((r) => setTimeout(r, 100));
    expect(shown(container)).toEqual(['1 of 3']);
  });

  it('keyboard=false removes tabIndex and ignores keys', async () => {
    const { container } = await render(<Carousel keyboard={false}>{slides}</Carousel>);
    expect(root(container).hasAttribute('tabindex')).toBe(false);
    expect(root(container).className).not.toContain('focus-visible');
    root(container).dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    await new Promise((r) => setTimeout(r, 100));
    expect(shown(container)).toEqual(['1 of 3']);
  });

  it('calls the caller onKeyDown first and respects its preventDefault', async () => {
    const onKeyDown = vi.fn((e: React.KeyboardEvent) => e.preventDefault());
    const { container } = await render(<Carousel onKeyDown={onKeyDown}>{slides}</Carousel>);
    root(container).focus();
    await userEvent.keyboard('{ArrowRight}');
    await new Promise((r) => setTimeout(r, 100));
    expect(onKeyDown).toHaveBeenCalledTimes(1);
    expect(shown(container)).toEqual(['1 of 3']);
  });

  it('does nothing and does not preventDefault when everything fits', async () => {
    const { container } = await render(<Carousel>{[<div key="a">A</div>]}</Carousel>);
    const ev = new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true });
    root(container).dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(false);
  });

  it('ignores arrows combined with modifier keys', async () => {
    const { container } = await render(<Carousel>{slides}</Carousel>);
    root(container).focus();
    for (const init of [{ key: 'ArrowLeft', altKey: true }, { key: 'ArrowRight', ctrlKey: true }]) {
      const ev = new KeyboardEvent('keydown', { ...init, bubbles: true, cancelable: true });
      root(container).dispatchEvent(ev);
      expect(ev.defaultPrevented).toBe(false);
    }
    await new Promise((r) => setTimeout(r, 100));
    expect(shown(container)).toEqual(['1 of 3']);
  });

  it("keeps focus in the carousel when a focused link's slide turns inert", async () => {
    const { container } = await render(
      <Carousel>
        {[<a key="a" href="#a">A</a>, <div key="b">B</div>, <div key="c">C</div>]}
      </Carousel>,
    );
    (container.querySelector('a') as HTMLAnchorElement).focus();
    await userEvent.keyboard('{ArrowRight}');
    await expect.poll(() => shown(container)).toEqual(['2 of 3']);
    expect(document.activeElement).toBe(root(container));
  });

  it('keeps focus in the carousel when the focused arrow turns disabled', async () => {
    const { container } = await render(<Carousel loop={false}>{slides}</Carousel>);
    const next = page.getByRole('button', { name: 'Next slide', exact: true });
    await next.click();
    await next.click();
    await expect.element(next).toBeDisabled();
    expect(document.activeElement).toBe(root(container));
  });
});
