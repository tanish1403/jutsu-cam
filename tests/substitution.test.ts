import { expect, test } from 'vitest';
import { substitutionPhase } from '../src/render/effects/substitutionPhase';

test('first second shows the log with no offset', () => {
  expect(substitutionPhase(0)).toEqual({ phase: 'log', offsetX: 0 });
  expect(substitutionPhase(999).phase).toBe('log');
});

test('return phase starts a quarter screen away and eases back', () => {
  expect(substitutionPhase(1000)).toEqual({ phase: 'return', offsetX: 0.25 });
  const mid = substitutionPhase(1750);
  expect(mid.phase).toBe('return');
  expect(mid.offsetX).toBeGreaterThan(0);
  expect(mid.offsetX).toBeLessThan(0.25);
});

test('done after 2.5 s', () => {
  expect(substitutionPhase(2500)).toEqual({ phase: 'done', offsetX: 0 });
  expect(substitutionPhase(5000).phase).toBe('done');
});
