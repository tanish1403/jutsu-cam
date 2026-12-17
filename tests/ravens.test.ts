import { expect, test } from 'vitest';
import { ravenTimeline } from '../src/render/effects/ravenTimeline';

test('starts as a burst with the user still visible', () => {
  expect(ravenTimeline(0)).toEqual({ phase: 'burst', hide: 0 });
});

test('the user is fully hidden 300 ms into the burst', () => {
  expect(ravenTimeline(300).hide).toBe(1);
});

test('the user stays hidden while the ravens are gone', () => {
  expect(ravenTimeline(1500)).toEqual({ phase: 'gone', hide: 1 });
});

test('the user fades back in at the end of the return', () => {
  expect(ravenTimeline(2500)).toEqual({ phase: 'return', hide: 1 });
  const h = ravenTimeline(3350).hide;
  expect(h).toBeGreaterThan(0);
  expect(h).toBeLessThan(1);
});

test('done after 3.5 s', () => {
  expect(ravenTimeline(3500)).toEqual({ phase: 'done', hide: 0 });
});
