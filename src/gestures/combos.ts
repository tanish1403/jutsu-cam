import type { FrameSign } from '../types';

export type Combo = {
  effect: 'fireball' | 'ravens' | 'shadowFlame' | 'vortex';
  name: string;
  steps: FrameSign[];
  needsPlate: boolean;
  kind: 'oneShot' | 'toggle';
};

/** Seal combos: start a seal with both palms 🙌, then make these three signs. */
export const COMBOS: Combo[] = [
  { effect: 'fireball', name: 'Fire Breath', steps: ['fist', 'two', 'three'], needsPlate: false, kind: 'oneShot' },
  { effect: 'ravens', name: 'Raven Scatter', steps: ['two', 'one', 'fist'], needsPlate: true, kind: 'oneShot' },
  { effect: 'shadowFlame', name: 'Shadow Flame', steps: ['three', 'two', 'one'], needsPlate: false, kind: 'toggle' },
  { effect: 'vortex', name: 'Vortex Step', steps: ['one', 'fist', 'one'], needsPlate: true, kind: 'oneShot' },
];

export function matchCombo(steps: FrameSign[]): { status: 'partial' } | { status: 'match'; combo: Combo } | { status: 'fail' } {
  const full = COMBOS.find((c) => c.steps.length === steps.length && c.steps.every((s, i) => s === steps[i]));
  if (full) return { status: 'match', combo: full };
  const prefix = COMBOS.some((c) => steps.every((s, i) => c.steps[i] === s));
  return prefix ? { status: 'partial' } : { status: 'fail' };
}
