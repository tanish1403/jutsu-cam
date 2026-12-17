import { describe, expect, test } from 'vitest';
import { classifyFrame, classifyHand, classifySealStep } from '../src/gestures/classify';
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
  test('index + pinky is other', () => {
    expect(classifyHand(makeHand({ index: true, pinky: true }))).toBe('other');
  });
  test('no landmarks is none', () => {
    expect(classifyHand({ landmarks: [], handedness: 'Right' })).toBe('none');
  });
});

describe('classifyFrame', () => {
  const two = makeHand({ index: true, middle: true });
  const three = makeHand({ index: true, middle: true, ring: true }, 'Left');
  const other = makeHand({ index: true, pinky: true });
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
  test('two open hands give openBoth', () => {
    expect(classifyFrame([open, open])).toBe('openBoth');
  });
  test('a single open hand is still open', () => {
    expect(classifyFrame([open])).toBe('open');
  });
  test('a single hand gives its sign', () => {
    expect(classifyFrame([two])).toBe('two');
  });
});

describe('classifySealStep', () => {
  const one = makeHand({ index: true });
  const two = makeHand({ index: true, middle: true });
  const fist = makeHand({}, 'Left');
  const open = makeHand({ thumb: true, index: true, middle: true, ring: true, pinky: true }, 'Left');

  test('a step sign with the other palm still up counts', () => {
    expect(classifySealStep([open, two])).toBe('two');
    expect(classifySealStep([fist, open])).toBe('fist');
  });
  test('both hands making the same step sign count once', () => {
    expect(classifySealStep([two, makeHand({ index: true, middle: true }, 'Left')])).toBe('two');
  });
  test('two different step signs give none', () => {
    expect(classifySealStep([one, fist])).toBe('none');
  });
  test('open palms alone are not a step', () => {
    expect(classifySealStep([open, open])).toBe('none');
    expect(classifySealStep([])).toBe('none');
  });
});
