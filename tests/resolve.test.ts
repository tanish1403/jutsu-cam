import { describe, expect, test } from 'vitest';
import { ACTION_INFO, DEFAULT_SIGNS, coversEyes, defaultAction, resolveAction } from '../src/gestures/resolve';
import { buildRecording, type SignStore } from '../src/gestures/signModel';
import { makeHand } from './fixtures/hands';

const open = makeHand({ thumb: true, index: true, middle: true, ring: true, pinky: true });
const two = makeHand({ index: true, middle: true });
const rock = makeHand({ index: true, pinky: true });
const palmCentre = () => {
  const ids = [0, 5, 9, 13, 17];
  return {
    x: ids.reduce((s, i) => s + open.landmarks[i].x, 0) / 5,
    y: ids.reduce((s, i) => s + open.landmarks[i].y, 0) / 5,
  };
};
const empty: SignStore = { version: 1, signs: {} };
const recorded = (action: 'fireball' | 'eyes', hand = two): SignStore => ({
  version: 1,
  signs: { [action]: buildRecording(Array.from({ length: 12 }, () => [hand]))! },
});

describe('coversEyes', () => {
  test('a palm on an eye covers it; a palm far away does not', () => {
    const c = palmCentre();
    expect(coversEyes([open], { centers: [{ x: c.x + 0.05, y: c.y }], width: 0.08 })).toBe(true);
    expect(coversEyes([open], { centers: [{ x: c.x + 0.3, y: c.y }], width: 0.08 })).toBe(false);
    expect(coversEyes([open], null)).toBe(false);
  });
});

describe('resolveAction', () => {
  const eyesAtPalm = () => ({ centers: [palmCentre()], width: 0.08 });

  test('an open palm over the eyes turns eyes off, never cancel (while eyes are on)', () => {
    expect(resolveAction([open], empty, true, eyesAtPalm())).toBe('eyesOff');
  });
  test('the same palm with no eye mode on is cancel', () => {
    expect(resolveAction([open], empty, false, eyesAtPalm())).toBe('cancel');
  });
  test('an open palm away from the eyes is cancel even with eyes on', () => {
    expect(resolveAction([open], empty, true, { centers: [{ x: 0.95, y: 0.1 }], width: 0.08 })).toBe('cancel');
  });
  test('default signs map to their jutsu', () => {
    expect(resolveAction([two], empty, false, null)).toBe('eyes');
    expect(defaultAction([rock])).toBe('fireball');
    expect(DEFAULT_SIGNS.thumbUp).toBe('ravens');
    expect(DEFAULT_SIGNS.ok).toBe('vortex');
    expect(DEFAULT_SIGNS.call).toBe('shadowFlame');
    expect(DEFAULT_SIGNS.fist).toBe('swap');
  });
  test('a recorded sign wins over the default it looks like', () => {
    expect(resolveAction([two], recorded('fireball'), false, null)).toBe('fireball');
  });
  test("a jutsu's default sign stops working once that jutsu has a recorded sign", () => {
    expect(resolveAction([two], recorded('eyes', rock), false, null)).toBeNull();
    expect(resolveAction([rock], recorded('eyes', rock), false, null)).toBe('eyes');
  });
  test('every action has a name and emoji', () => {
    for (const info of Object.values(ACTION_INFO)) expect(info.name && info.emoji).toBeTruthy();
  });
});
