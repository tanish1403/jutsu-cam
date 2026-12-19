import { describe, expect, test } from 'vitest';
import {
  MATCH_THRESHOLD,
  buildRecording,
  conflictWith,
  featureDistance,
  handFeatures,
  loadStore,
  matchSign,
  type SignStore,
} from '../src/gestures/signModel';
import type { HandInput } from '../src/types';
import { makeHand } from './fixtures/hands';

const two = () => makeHand({ index: true, middle: true });
const fist = () => makeHand({});
const rock = () => makeHand({ index: true, pinky: true }, 'Left');

/** Moves and scales a hand, as if it were farther away and elsewhere in the frame. */
const moved = (h: HandInput, dx: number, dy: number, k: number): HandInput => ({
  ...h,
  landmarks: h.landmarks.map((p) => ({ x: 0.5 + (p.x - 0.5) * k + dx, y: 0.5 + (p.y - 0.5) * k + dy, z: 0 })),
});
/** Adds small deterministic jitter to every point. */
const jitter = (h: HandInput, amt = 0.005, seed = 1): HandInput => ({
  ...h,
  landmarks: h.landmarks.map((p, i) => ({
    x: p.x + Math.sin(i * 12.9898 + seed) * amt,
    y: p.y + Math.cos(i * 78.233 + seed) * amt,
    z: 0,
  })),
});

const storeWith = (action: 'fireball' | 'eyes', frames: HandInput[][]): SignStore => ({
  version: 1,
  signs: { [action]: buildRecording(frames)! },
});

describe('handFeatures and featureDistance', () => {
  test('the same hand moved and scaled is the same sign', () => {
    const a = handFeatures([two()])!;
    const b = handFeatures([moved(two(), 0.1, -0.05, 0.6)])!;
    expect(a).toHaveLength(42);
    expect(featureDistance(a, b)).toBeLessThan(1e-6);
  });
  test('two hands give 86 numbers; no hands gives null', () => {
    expect(handFeatures([two(), rock()])).toHaveLength(86);
    expect(handFeatures([])).toBeNull();
  });
  test('different shapes are far apart; jittered copies are close', () => {
    const d = (x: HandInput, y: HandInput) => featureDistance(handFeatures([x])!, handFeatures([y])!);
    expect(d(two(), fist())).toBeGreaterThan(MATCH_THRESHOLD);
    expect(d(two(), jitter(two()))).toBeLessThan(MATCH_THRESHOLD);
  });
  test('different hand counts never match', () => {
    expect(featureDistance(handFeatures([two()])!, handFeatures([two(), two()])!)).toBe(Infinity);
  });
});

describe('matchSign', () => {
  const frames = Array.from({ length: 30 }, (_, i) => [jitter(rock(), 0.004, i)]);
  const store = storeWith('fireball', frames);

  test('a jittered copy of the recorded sign matches its action', () => {
    expect(matchSign(store, [jitter(rock(), 0.004, 99)])?.action).toBe('fireball');
  });
  test('a different shape does not match', () => {
    expect(matchSign(store, [two()])).toBeNull();
  });
  test('a one-handed recorded sign still matches with another hand in view', () => {
    expect(matchSign(store, [two(), jitter(rock(), 0.004, 7)])?.action).toBe('fireball');
  });
});

describe('buildRecording', () => {
  test('too few frames with hands gives nothing', () => {
    expect(buildRecording(Array.from({ length: 5 }, () => [two()]))).toBeNull();
    expect(buildRecording(Array.from({ length: 50 }, () => []))).toBeNull();
  });
  test('a long recording keeps at most 40 samples, with the majority hand count', () => {
    const frames = [...Array.from({ length: 90 }, () => [two()]), ...Array.from({ length: 10 }, () => [two(), two()])];
    const rec = buildRecording(frames)!;
    expect(rec.hands).toBe(1);
    expect(rec.samples).toHaveLength(40);
    expect(rec.samples.every((s) => s.length === 42)).toBe(true);
  });
});

describe('loadStore', () => {
  test('bad, foreign or missing data gives an empty store', () => {
    for (const raw of ['{bad', '{"version":9}', 'null', '{"version":1,"signs":{"eyes":{"hands":3,"samples":[]}}}', null]) {
      expect(loadStore(raw)).toEqual({ version: 1, signs: {} });
    }
  });
  test('a saved store round-trips, dropping unknown actions', () => {
    const store = storeWith('eyes', Array.from({ length: 12 }, () => [rock()]));
    const raw = JSON.stringify({ ...store, signs: { ...store.signs, bogus: store.signs.eyes } });
    expect(loadStore(raw)).toEqual(store);
  });
});

describe('conflictWith', () => {
  test('reports the action most frames already resolve to', () => {
    const frames = Array.from({ length: 20 }, () => [two()]);
    const rec = buildRecording(frames)!;
    const empty: SignStore = { version: 1, signs: {} };
    expect(conflictWith(empty, 'ravens', rec, frames, () => 'fireball')).toBe('fireball');
    expect(conflictWith(empty, 'ravens', rec, frames, () => null)).toBeNull();
  });
  test('a recorded sign for another action counts as a conflict; its own old sign does not', () => {
    const frames = Array.from({ length: 20 }, (_, i) => [jitter(rock(), 0.004, i)]);
    const store = storeWith('fireball', frames);
    const rec = buildRecording(frames)!;
    expect(conflictWith(store, 'ravens', rec, frames, () => null)).toBe('fireball');
    expect(conflictWith(store, 'fireball', rec, frames, () => null)).toBeNull();
  });
});
