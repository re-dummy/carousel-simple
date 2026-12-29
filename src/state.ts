export type Effect = 'slide' | 'fade';

const mod = (n: number, m: number): number => ((n % m) + m) % m;
const clamp = (n: number, lo: number, hi: number): number => Math.min(Math.max(n, lo), hi);

export const normalizePerView = (n: number): number => (Number.isFinite(n) && n >= 1 ? n : 1);

export const cloneCount = (effect: Effect, loop: boolean, count: number, perView: number): number =>
  effect === 'slide' && loop && count > perView ? Math.ceil(perView) : 0;

export const maxIndex = (count: number, perView: number, loop: boolean): number =>
  Math.max(0, loop ? count - 1 : Math.ceil(count - perView));

export const clampIndex = (index: number, max: number): number => clamp(index, 0, max);

export const toPos = (index: number, c: number): number => index + c;

export const toIndex = (pos: number, count: number, c: number): number =>
  c > 0 ? mod(pos - c, count) : pos;

export const move = (
  pos: number,
  delta: -1 | 1,
  count: number,
  c: number,
  loop: boolean,
  max: number,
): number => {
  const next = pos + delta;
  if (c > 0) return clamp(next, c - 1, count + c);
  return loop ? mod(next, count) : clamp(next, 0, max);
};

export const settle = (pos: number, count: number, c: number): number =>
  pos < c ? pos + count : pos >= count + c ? pos - count : pos;

export const offset = (pos: number, count: number, perView: number, c: number): number =>
  c > 0 ? pos : Math.min(pos, Math.max(0, count - perView));

export const isShown = (slot: number, o: number, perView: number): boolean =>
  slot + 1 > o + 1e-6 && slot < o + perView - 1e-6;

export const canMove = (index: number, delta: -1 | 1, max: number, loop: boolean): boolean =>
  loop || (delta < 0 ? index > 0 : index < max);
