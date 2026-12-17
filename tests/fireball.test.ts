import { expect, test } from 'vitest';
import { fireballPhase, mouthPoint } from '../src/render/effects/fireballPhase';

test('emits for 3 seconds, then lets the last flames die out', () => {
  expect(fireballPhase(0)).toEqual({ emitting: true, done: false });
  expect(fireballPhase(2999)).toEqual({ emitting: true, done: false });
  expect(fireballPhase(3000)).toEqual({ emitting: false, done: false });
  expect(fireballPhase(3600)).toEqual({ emitting: false, done: true });
});

test('mouth point is between the inner lips', () => {
  const face = Array.from({ length: 478 }, () => ({ x: 0, y: 0 }));
  face[13] = { x: 0.4, y: 0.6 };
  face[14] = { x: 0.4, y: 0.7 };
  const m = mouthPoint(face)!;
  expect(m.x).toBeCloseTo(0.4);
  expect(m.y).toBeCloseTo(0.65);
});

test('no mouth point without a full face', () => {
  expect(mouthPoint([])).toBeNull();
});
