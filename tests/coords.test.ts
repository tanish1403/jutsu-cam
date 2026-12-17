import { expect, test } from 'vitest';
import { normToScreen } from '../src/camera/coords';

const video = { w: 640, h: 480 };

test('centre maps to screen centre on a wide screen (cover-fit)', () => {
  expect(normToScreen({ x: 0.5, y: 0.5 }, video, { w: 1000, h: 500 }, false)).toEqual({ x: 500, y: 250 });
});

test('left edge maps to x=0 and the cropped top lands above the screen', () => {
  expect(normToScreen({ x: 0, y: 0.5 }, video, { w: 1000, h: 500 }, false)).toEqual({ x: 0, y: 250 });
  expect(normToScreen({ x: 0, y: 0 }, video, { w: 1000, h: 500 }, false).y).toBeCloseTo(-125);
});

test('mirroring flips x', () => {
  expect(normToScreen({ x: 0.25, y: 0.5 }, video, { w: 1000, h: 500 }, true)).toEqual({ x: 750, y: 250 });
});

test('centre stays centred on a portrait screen', () => {
  expect(normToScreen({ x: 0.5, y: 0.5 }, video, { w: 400, h: 800 }, false)).toEqual({ x: 200, y: 400 });
});
