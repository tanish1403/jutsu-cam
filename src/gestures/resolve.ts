import type { FrameSign, HandInput, Pt } from '../types';
import { classifyFrame } from './classify';
import { matchSign, type Action, type SignStore } from './signModel';

/** The built-in sign for each jutsu (used unless the user recorded their own). */
export const DEFAULT_SIGNS: Record<Exclude<FrameSign, 'none'>, Action> = {
  two: 'eyes',
  three: 'moon',
  one: 'invisible',
  twoBoth: 'clones',
  fist: 'swap',
  call: 'shadowFlame',
  rock: 'fireball',
  thumbUp: 'ravens',
  ok: 'vortex',
  open: 'cancel',
};

/** Display name, default-sign emoji, and whether it needs the captured room (📷). */
export const ACTION_INFO: Record<Action, { name: string; emoji: string; plate: boolean }> = {
  eyes: { name: 'Eyes (next stage)', emoji: '✌️', plate: false },
  moon: { name: 'Moon Eyes', emoji: '🤟', plate: false },
  eyesOff: { name: 'Eyes off', emoji: '🙈', plate: false },
  invisible: { name: 'Invisibility', emoji: '☝️', plate: true },
  clones: { name: 'Echo Clones', emoji: '✌️✌️', plate: true },
  swap: { name: 'Swap with a crate', emoji: '✊', plate: true },
  shadowFlame: { name: 'Shadow Flame', emoji: '🤙', plate: false },
  fireball: { name: 'Fire Breath', emoji: '🤘', plate: false },
  ravens: { name: 'Raven Scatter', emoji: '👍', plate: true },
  vortex: { name: 'Vortex Step', emoji: '👌', plate: true },
  cancel: { name: 'Cancel everything', emoji: '🖐', plate: false },
};

export type EyeSpot = { centers: Pt[]; width: number };

/** True when a hand's palm centre (mean of the wrist and four knuckles) is within one eye-width of an eye. */
export function coversEyes(hands: HandInput[], eyes: EyeSpot | null): boolean {
  if (!eyes) return false;
  return hands.some((h) => {
    if (h.landmarks.length < 21) return false;
    const ids = [0, 5, 9, 13, 17];
    const x = ids.reduce((s, i) => s + h.landmarks[i].x, 0) / ids.length;
    const y = ids.reduce((s, i) => s + h.landmarks[i].y, 0) / ids.length;
    return eyes.centers.some((c) => Math.hypot(c.x - x, c.y - y) <= eyes.width);
  });
}

export function defaultAction(hands: HandInput[]): Action | null {
  const sign = classifyFrame(hands);
  return sign === 'none' ? null : DEFAULT_SIGNS[sign];
}

/**
 * What the hands in this frame ask for:
 * 1. a palm over the eyes, when an eye mode is on;
 * 2. a recorded sign;
 * 3. the default sign, unless that jutsu has a recorded sign.
 */
export function resolveAction(hands: HandInput[], store: SignStore, eyesOn: boolean, eyes: EyeSpot | null): Action | null {
  if (hands.length === 0) return null;
  if (eyesOn && coversEyes(hands, eyes)) return 'eyesOff';
  const rec = matchSign(store, hands);
  if (rec) return rec.action;
  const d = defaultAction(hands);
  return d && !store.signs[d] ? d : null;
}
