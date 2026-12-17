import { expect, test } from 'vitest';
import { createSmoother, eyeGeometry } from '../src/tracking/face';
import type { Pt } from '../src/types';

function faceWithIris(cx: number, cy: number, r: number): Pt[] {
  const lm: Pt[] = Array.from({ length: 478 }, () => ({ x: 0.5, y: 0.5, z: 0 }));
  const ring = (c: number) => {
    lm[c] = { x: cx, y: cy, z: 0 };
    lm[c + 1] = { x: cx + r, y: cy, z: 0 };
    lm[c + 2] = { x: cx, y: cy - r, z: 0 };
    lm[c + 3] = { x: cx - r, y: cy, z: 0 };
    lm[c + 4] = { x: cx, y: cy + r, z: 0 };
  };
  ring(468);
  ring(473);
  return lm;
}

test('eyeGeometry finds the iris centre and radius', () => {
  const g = eyeGeometry(faceWithIris(0.4, 0.5, 0.02))!;
  expect(g.right.center.x).toBeCloseTo(0.4);
  expect(g.right.center.y).toBeCloseTo(0.5);
  expect(g.right.radius).toBeCloseTo(0.02);
  expect(g.left.radius).toBeCloseTo(0.02);
  expect(g.right.contour).toHaveLength(16);
  expect(g.left.contour).toHaveLength(16);
});

test('eyeGeometry returns null without iris landmarks', () => {
  expect(eyeGeometry(Array.from({ length: 400 }, () => ({ x: 0, y: 0 })))).toBeNull();
  expect(eyeGeometry([])).toBeNull();
});

test('smoother blends toward new values', () => {
  const s = createSmoother(0.5);
  expect(s.next([0])).toEqual([0]);
  expect(s.next([10])).toEqual([5]);
});

test('smoother restarts after a missing frame', () => {
  const s = createSmoother(0.5);
  s.next([0]);
  expect(s.next(null)).toBeNull();
  expect(s.next([10])).toEqual([10]);
});
