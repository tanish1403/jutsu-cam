import { expect, test } from 'vitest';
import { substitutionPhase } from '../src/render/effects/substitutionPhase';

test('until Swap is turned off, the decoy stays with no offset', () => {
  expect(substitutionPhase(null)).toEqual({ phase: 'decoy', offsetX: 0 });
});

test('after turning off, the user slides back from a quarter screen away over 1.5 s', () => {
  expect(substitutionPhase(0)).toEqual({ phase: 'return', offsetX: 0.25 });
  const late = substitutionPhase(1499);
  expect(late.phase).toBe('return');
  expect(late.offsetX).toBeGreaterThan(0);
  expect(late.offsetX).toBeLessThan(0.001);
});

test('done 1.5 s after turning off', () => {
  expect(substitutionPhase(1500)).toEqual({ phase: 'done', offsetX: 0 });
  expect(substitutionPhase(5000).phase).toBe('done');
});
