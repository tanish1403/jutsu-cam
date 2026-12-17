import { expect, test } from 'vitest';
import { createClock } from '../src/tracking/clock';

test('passes increasing timestamps through', () => {
  const c = createClock();
  expect(c.next(100)).toBe(100);
  expect(c.next(150)).toBe(150);
});

test('never repeats or goes backwards', () => {
  const c = createClock();
  c.next(101);
  expect(c.next(100)).toBe(102);
  expect(c.next(102)).toBe(103);
});
