import { expect, test } from 'vitest';
import { createExclusive } from '../src/util/exclusive';
import { createDoubleTap } from '../src/util/doubleTap';
import { clampFireSize } from '../src/render/effects/fireballPhase';

test('starting a one-shot cancels any other one-shot still running', () => {
  const log: string[] = [];
  const fake = (name: string, running: boolean) => ({ active: () => running, cancel: () => log.push(name) });
  const group = createExclusive({ swap: fake('swap', false), ravens: fake('ravens', true), vortex: fake('vortex', false) });
  group.cancelOthers('vortex');
  expect(log).toEqual(['ravens']);
});

test('a second tap within 350 ms is a double tap; a slow one is not', () => {
  const d = createDoubleTap(350);
  expect(d.tap(1000)).toBe(false);
  expect(d.tap(1200)).toBe(true);
  expect(d.tap(1300)).toBe(false); // the pair was used up
  expect(d.tap(2000)).toBe(false);
});

test('fire particles never exceed half the screen height or the GPU point limit', () => {
  expect(clampFireSize(900, 800, 1024)).toBe(400);
  expect(clampFireSize(900, 4000, 512)).toBe(512);
  expect(clampFireSize(100, 800, 1024)).toBe(100);
});
