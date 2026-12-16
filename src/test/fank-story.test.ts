import { describe, expect, it } from 'vitest';
import { filmTime, slidePosition, storyState } from '../lib/fank-story';
describe('Scroll-driven FANK film', () => {
  it('uses four captions in the first chapter', () => {
    expect([0, 0.16, 0.31, 0.46].map(p => storyState(p).slide)).toEqual([0, 1, 2, 3]);
  });
  it('restarts the same film at the beginning of the content chapter', () => {
    expect(filmTime(0.6, 13.625)).toBe(0);
    expect(filmTime(0.3, 13.625)).toBeCloseTo(filmTime(0.8, 13.625));
  });
  it('keeps all four content slides reachable through the end', () => {
    expect([0.61, 0.71, 0.81, 1].map(p => storyState(p).slide)).toEqual([4, 5, 6, 7]);
  });
  it('navigation targets reach exactly the eight slides in order', () => {
    expect(Array.from({ length: 8 }, (_, i) => storyState(slidePosition(i)).slide)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  });
  it('clamps scroll overshoot and never seeks beyond the film', () => {
    expect(storyState(-1).slide).toBe(0);
    expect(storyState(2).slide).toBe(7);
    expect(filmTime(2, 13.625)).toBeLessThan(13.625);
  });
});
