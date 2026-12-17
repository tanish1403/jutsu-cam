import { expect, test } from 'vitest';
import { vortexTimeline } from '../src/render/effects/vortexTimeline';

test('starts untwisted and visible', () => {
  expect(vortexTimeline(0)).toEqual({ twist: 0, hide: 0, done: false });
});

test('the user is gone once fully pulled in', () => {
  expect(vortexTimeline(1200).hide).toBe(1);
});

test('a pause with the room showing', () => {
  expect(vortexTimeline(1500)).toEqual({ twist: 0, hide: 1, done: false });
});

test('untwists on the way back', () => {
  const t = vortexTimeline(2000).twist;
  expect(t).toBeGreaterThan(0);
  expect(t).toBeLessThan(1);
});

test('done after 3 s', () => {
  expect(vortexTimeline(3000).done).toBe(true);
});
