import { expect, test } from 'vitest';
import { createSizeWatcher, singleFlight } from '../src/util/flow';

test('singleFlight shares one run while it is in progress', async () => {
  let runs = 0;
  let release!: () => void;
  const f = singleFlight(() => {
    runs++;
    return new Promise<void>((r) => (release = r));
  });
  const a = f();
  const b = f();
  expect(runs).toBe(1);
  release();
  await Promise.all([a, b]);
  const c = f(); // a fresh run once the first one finished
  expect(runs).toBe(2);
  release();
  await c;
});

test('size watcher reports a change only when the size differs from the last one', () => {
  const w = createSizeWatcher();
  expect(w.changed(640, 480)).toBe(false); // first size is the baseline
  expect(w.changed(640, 480)).toBe(false);
  expect(w.changed(480, 640)).toBe(true); // rotated
  expect(w.changed(480, 640)).toBe(false);
});
