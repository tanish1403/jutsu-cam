import { describe, expect, test } from 'vitest';
import { nextSteps } from '../src/gestures/combos';
import { TUTORIAL, tutorialNext } from '../src/ui/tutorialSteps';

describe('nextSteps', () => {
  test('at the start every combo has a first sign', () => {
    expect(nextSteps([]).map((n) => n.sign).sort()).toEqual(['fist', 'one', 'three', 'two']);
  });
  test('after fist only Fire Breath continues, with two', () => {
    expect(nextSteps(['fist'])).toEqual([{ sign: 'two', name: 'Fire Breath' }]);
  });
  test('a finished or dead sequence has no next step', () => {
    expect(nextSteps(['fist', 'two', 'three'])).toEqual([]);
    expect(nextSteps(['fist', 'one'])).toEqual([]);
  });
});

describe('tutorial', () => {
  test('the guided steps follow ember on, ember off, seal, fire breath', () => {
    let i = 1;
    i = tutorialNext(i, { type: 'trigger', effect: 'storm' });
    expect(i).toBe(1);
    i = tutorialNext(i, { type: 'trigger', effect: 'ember' });
    i = tutorialNext(i, { type: 'off', effect: 'ember' });
    i = tutorialNext(i, { type: 'sealStart' });
    expect(i).toBe(4);
    i = tutorialNext(i, { type: 'trigger', effect: 'fireball' });
    expect(i).toBe(TUTORIAL.length - 1);
  });
  test('a seal that runs out during the combo step goes back to the seal start', () => {
    expect(tutorialNext(4, { type: 'sealFail' })).toBe(3);
  });
  test('the welcome and last steps wait for the button', () => {
    expect(tutorialNext(0, { type: 'sealStart' })).toBe(0);
    expect(tutorialNext(TUTORIAL.length - 1, { type: 'sealStart' })).toBe(TUTORIAL.length - 1);
  });
});
