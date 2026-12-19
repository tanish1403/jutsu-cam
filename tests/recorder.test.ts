import { describe, expect, test } from 'vitest';
import { createRecorder } from '../src/ui/recorder';
import { makeHand } from './fixtures/hands';

const hand = makeHand({ index: true, pinky: true });

describe('createRecorder', () => {
  test('idle until started', () => {
    expect(createRecorder().step([hand], 0).phase).toBe('idle');
  });
  test('counts down 3, 2, 1, records for 3 s, then hands back the frames once', () => {
    const r = createRecorder();
    r.start('fireball', 0);
    expect(r.step([hand], 0)).toMatchObject({ phase: 'countdown', countdown: 3 });
    expect(r.step([hand], 1500)).toMatchObject({ phase: 'countdown', countdown: 2 });
    expect(r.step([hand], 2999)).toMatchObject({ phase: 'countdown', countdown: 1 });
    expect(r.step([hand], 3000)).toMatchObject({ phase: 'recording', progress: 0 });
    let last = r.step([hand], 4500);
    expect(last.phase).toBe('recording');
    expect(last.progress).toBeCloseTo(0.5, 2);
    for (let t = 4533; t < 6000; t += 33) last = r.step([hand], t);
    const done = r.step([hand], 6000);
    expect(done.phase).toBe('done');
    expect(done.action).toBe('fireball');
    expect(done.frames!.length).toBeGreaterThan(40);
    expect(r.step([hand], 6033).phase).toBe('idle');
  });
  test('no hands while recording fails', () => {
    const r = createRecorder();
    r.start('ravens', 0);
    let out = r.step([], 0);
    for (let t = 33; t < 6000; t += 33) out = r.step([], t);
    out = r.step([], 6000);
    expect(out.phase).toBe('failed');
  });
  test('cancel goes back to idle', () => {
    const r = createRecorder();
    r.start('ravens', 0);
    r.cancel();
    expect(r.step([hand], 100).phase).toBe('idle');
  });
});
