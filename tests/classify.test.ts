import { describe, expect, test } from 'vitest';
import { classifyFrame, classifyHand } from '../src/gestures/classify';
import { makeHand } from './fixtures/hands';

describe('classifyHand', () => {
  test('index only is one', () => {
    expect(classifyHand(makeHand({ index: true }))).toBe('one');
  });
  test('index + middle is two, thumb ignored', () => {
    expect(classifyHand(makeHand({ index: true, middle: true }))).toBe('two');
    expect(classifyHand(makeHand({ thumb: true, index: true, middle: true }))).toBe('two');
  });
  test('index + middle + ring is three', () => {
    expect(classifyHand(makeHand({ index: true, middle: true, ring: true }))).toBe('three');
  });
  test('all curled is fist, even with thumb out', () => {
    expect(classifyHand(makeHand({}))).toBe('fist');
    expect(classifyHand(makeHand({ thumb: true }))).toBe('fist');
  });
  test('all five extended is open', () => {
    expect(classifyHand(makeHand({ thumb: true, index: true, middle: true, ring: true, pinky: true }))).toBe('open');
  });
  test('four fingers without thumb is other', () => {
    expect(classifyHand(makeHand({ index: true, middle: true, ring: true, pinky: true }))).toBe('other');
  });
  test('index + pinky is rock, with or without the thumb', () => {
    expect(classifyHand(makeHand({ index: true, pinky: true }))).toBe('rock');
    expect(classifyHand(makeHand({ thumb: true, index: true, pinky: true }))).toBe('rock');
  });
  test('thumb + pinky is call', () => {
    expect(classifyHand(makeHand({ thumb: true, pinky: true }))).toBe('call');
  });
  test('pinky alone is other', () => {
    expect(classifyHand(makeHand({ pinky: true }))).toBe('other');
  });
  test('a fist with the thumb pointing up is thumbUp; a sideways thumb is still a fist', () => {
    expect(classifyHand(makeHand({ thumbUp: true }))).toBe('thumbUp');
    expect(classifyHand(makeHand({ thumb: true }))).toBe('fist');
  });
  test('thumb tip on index tip with three fingers out is ok', () => {
    expect(classifyHand(makeHand({ ok: true }))).toBe('ok');
  });
  test('no landmarks is none', () => {
    expect(classifyHand({ landmarks: [], handedness: 'Right' })).toBe('none');
  });
});

describe('classifyFrame', () => {
  const two = makeHand({ index: true, middle: true });
  const three = makeHand({ index: true, middle: true, ring: true }, 'Left');
  const other = makeHand({ middle: true });
  const open = makeHand({ thumb: true, index: true, middle: true, ring: true, pinky: true });

  test('no hands is none', () => {
    expect(classifyFrame([])).toBe('none');
  });
  test('two hands both showing two is twoBoth', () => {
    expect(classifyFrame([two, makeHand({ index: true, middle: true }, 'Left')])).toBe('twoBoth');
  });
  test('hands that disagree give none', () => {
    expect(classifyFrame([two, three])).toBe('none');
  });
  test('one signing hand plus an unrecognised hand gives that sign', () => {
    expect(classifyFrame([three, other])).toBe('three');
  });
  test('two open hands give open', () => {
    expect(classifyFrame([open, open])).toBe('open');
  });
  test('a single open hand is still open', () => {
    expect(classifyFrame([open])).toBe('open');
  });
  test('a single hand gives its sign', () => {
    expect(classifyFrame([two])).toBe('two');
  });
});

