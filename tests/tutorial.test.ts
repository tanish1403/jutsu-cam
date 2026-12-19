import { describe, expect, test } from 'vitest';
import { TUTORIAL, tutorialNext } from '../src/ui/tutorialSteps';

describe('tutorial', () => {
  test('the guided steps follow eyes on, stage 2, eyes off, Fire Breath', () => {
    expect(TUTORIAL).toHaveLength(6);
    let i = 1;
    i = tutorialNext(i, { type: 'trigger', effect: 'moon' });
    expect(i).toBe(1);
    i = tutorialNext(i, { type: 'trigger', effect: 'eyes' });
    expect(i).toBe(2);
    i = tutorialNext(i, { type: 'eyeStage', stage: 1 });
    expect(i).toBe(2);
    i = tutorialNext(i, { type: 'eyeStage', stage: 2 });
    i = tutorialNext(i, { type: 'off', effect: 'eyes' });
    expect(i).toBe(4);
    i = tutorialNext(i, { type: 'trigger', effect: 'fireball' });
    expect(i).toBe(5);
  });
  test('the welcome and last steps wait for the button', () => {
    expect(tutorialNext(0, { type: 'trigger', effect: 'eyes' })).toBe(0);
    expect(tutorialNext(5, { type: 'trigger', effect: 'eyes' })).toBe(5);
  });
});
