import { expect, test } from 'vitest';
import { maskBBox } from '../src/tracking/segment';

function mask(w: number, h: number, fill: (x: number, y: number) => number) {
  const m = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) m[y * w + x] = fill(x, y);
  return m;
}

test('bounding box of the person in normalised coords', () => {
  const m = mask(10, 10, (x, y) => (x >= 2 && x <= 4 && y >= 3 && y <= 7 ? 1 : 0));
  const b = maskBBox(m, 10, 10)!;
  expect(b.x).toBeCloseTo(0.2);
  expect(b.y).toBeCloseTo(0.3);
  expect(b.w).toBeCloseTo(0.3);
  expect(b.h).toBeCloseTo(0.5);
});

test('empty mask has no bounding box', () => {
  expect(maskBBox(new Float32Array(100), 10, 10)).toBeNull();
});

test('values below the threshold do not count', () => {
  expect(maskBBox(mask(10, 10, () => 0.4), 10, 10)).toBeNull();
});
