import { describe, it, expect } from 'vitest';
import {
  canMove,
  clampIndex,
  cloneCount,
  isShown,
  maxIndex,
  move,
  normalizePerView,
  offset,
  settle,
  toIndex,
  toPos,
} from '../src/state';

describe('state', () => {
  it('normalizes perView', () => {
    expect(normalizePerView(3)).toBe(3);
    expect(normalizePerView(1.2)).toBe(1.2);
    expect(normalizePerView(0.5)).toBe(1);
    expect(normalizePerView(Number.NaN)).toBe(1);
  });
  it('clones ceil(perView) slides only for a looping slide effect with more slides than fit', () => {
    expect(cloneCount('slide', true, 2, 1)).toBe(1);
    expect(cloneCount('slide', true, 5, 1.2)).toBe(2);
    expect(cloneCount('slide', true, 5, 3)).toBe(3);
    expect(cloneCount('slide', true, 3, 3)).toBe(0); // all fit
    expect(cloneCount('slide', true, 1, 1)).toBe(0);
    expect(cloneCount('fade', true, 5, 1)).toBe(0);
    expect(cloneCount('slide', false, 5, 1)).toBe(0);
  });
  it('maps positions and indexes with clones', () => {
    expect(toPos(0, 1)).toBe(1);
    expect(toIndex(0, 5, 1)).toBe(4);
    expect(toIndex(6, 5, 1)).toBe(0);
    expect(toIndex(3, 5, 0)).toBe(3);
    expect(toPos(0, 3)).toBe(3);
    expect(toIndex(1, 5, 3)).toBe(3); // head clone of slide index 3
    expect(toIndex(8, 5, 3)).toBe(0); // tail clone of slide index 0
  });
  it('moves past the last slide onto the clone, then settles to the first', () => {
    const p = move(5, 1, 5, 1, true, 4); // index 4 → clone
    expect(p).toBe(6);
    expect(settle(p, 5, 1)).toBe(1);
    expect(settle(move(1, -1, 5, 1, true, 4), 5, 1)).toBe(5);
    expect(settle(move(7, 1, 5, 3, true, 4), 5, 3)).toBe(3); // perView 3
    expect(settle(move(3, -1, 5, 3, true, 4), 5, 3)).toBe(7);
  });
  it('wraps without clones (fade) and clamps without loop', () => {
    expect(move(4, 1, 5, 0, true, 4)).toBe(0);
    expect(move(0, -1, 5, 0, true, 4)).toBe(4);
    expect(move(4, 1, 5, 0, false, 4)).toBe(4);
    expect(move(2, 1, 5, 0, false, 2)).toBe(2);
    expect(canMove(4, 1, 4, false)).toBe(false);
    expect(canMove(0, -1, 4, false)).toBe(false);
    expect(canMove(0, -1, 4, true)).toBe(true);
  });
  it('stops at the last full view without loop', () => {
    expect(maxIndex(5, 1, false)).toBe(4);
    expect(maxIndex(5, 3, false)).toBe(2);
    expect(maxIndex(5, 1.2, false)).toBe(4);
    expect(maxIndex(5, 3, true)).toBe(4);
    expect(maxIndex(2, 3, false)).toBe(0);
    expect(maxIndex(0, 1, true)).toBe(0);
    expect(offset(4, 5, 1.2, 0)).toBeCloseTo(3.8); // slide 5 fully visible at the right edge
    expect(offset(2, 5, 3, 0)).toBe(2);
    expect(offset(7, 5, 3, 3)).toBe(7);
  });
  it('shows the slots that overlap the view, including a peek', () => {
    const shown = (o: number, pv: number, n: number) =>
      Array.from({ length: n }, (_, s) => s).filter((s) => isShown(s, o, pv));
    expect(shown(1, 1, 7)).toEqual([1]);
    expect(shown(0, 1.2, 5)).toEqual([0, 1]);
    expect(shown(3.8, 1.2, 5)).toEqual([3, 4]);
    expect(shown(2, 3, 5)).toEqual([2, 3, 4]);
  });
  it('clamps a stale index when count shrinks or perView grows (Review Focus 2)', () => {
    expect(clampIndex(4, maxIndex(2, 1, true))).toBe(1);
    expect(clampIndex(4, maxIndex(5, 3, false))).toBe(2);
    expect(clampIndex(-3, 4)).toBe(0);
    expect(clampIndex(2, maxIndex(0, 1, true))).toBe(0);
  });
});
