import { expect, test } from 'vitest';
import { FrameRing } from '../src/render/frameRing';

test('get(delay) returns frames newest-first and clamps to the oldest', () => {
  const r = new FrameRing<string>(3);
  ['a', 'b', 'c', 'd'].forEach((x) => r.push(x));
  expect(r.get(0)).toBe('d');
  expect(r.get(2)).toBe('b');
  expect(r.get(5)).toBe('b');
  expect(r.size()).toBe(3);
});

test('an empty ring returns undefined', () => {
  expect(new FrameRing<string>(3).get(0)).toBeUndefined();
});

test('clear empties the ring', () => {
  const r = new FrameRing<number>(3);
  r.push(1);
  r.clear();
  expect(r.size()).toBe(0);
  expect(r.get(0)).toBeUndefined();
});
