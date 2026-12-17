import type { FrameSign } from '../types';

export type Combo = {
  effect: 'fireball' | 'crows' | 'amaterasu' | 'kamui';
  name: string;
  steps: FrameSign[];
  needsPlate: boolean;
  kind: 'oneShot' | 'toggle';
};

/** Seal combos: start a seal with both palms 🙌, then make these three signs. */
export const COMBOS: Combo[] = [
  { effect: 'fireball', name: 'Fireball', steps: ['fist', 'two', 'three'], needsPlate: false, kind: 'oneShot' },
  { effect: 'crows', name: 'Crow Genjutsu', steps: ['two', 'one', 'fist'], needsPlate: true, kind: 'oneShot' },
  { effect: 'amaterasu', name: 'Amaterasu', steps: ['three', 'two', 'one'], needsPlate: false, kind: 'toggle' },
  { effect: 'kamui', name: 'Kamui', steps: ['one', 'fist', 'one'], needsPlate: true, kind: 'oneShot' },
];

export function matchCombo(steps: FrameSign[]): { status: 'partial' } | { status: 'match'; combo: Combo } | { status: 'fail' } {
  const full = COMBOS.find((c) => c.steps.length === steps.length && c.steps.every((s, i) => s === steps[i]));
  if (full) return { status: 'match', combo: full };
  const prefix = COMBOS.some((c) => steps.every((s, i) => c.steps[i] === s));
  return prefix ? { status: 'partial' } : { status: 'fail' };
}
