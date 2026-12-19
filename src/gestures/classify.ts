import type { FrameSign, HandInput, HandSign, Pt } from '../types';

/** A finger counts as extended when its tip is this much farther from the wrist than its PIP joint. */
const FINGER_RATIO = 1.15;
/** The thumb counts as extended when its tip is this much farther from the index knuckle than the thumb's own knuckle is. */
const THUMB_RATIO = 1.2;
/** 👌: thumb and index tips closer than this × palm size. */
const OK_TOUCH = 0.35;
/** 👍: the thumb tip must be higher than every other point by this × palm size. */
const THUMB_UP_MARGIN = 0.3;

const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);

/** [PIP, TIP] landmark indices for index, middle, ring, pinky. */
const FINGERS: ReadonlyArray<[number, number]> = [
  [6, 8],
  [10, 12],
  [14, 16],
  [18, 20],
];

export function classifyHand(h: HandInput): HandSign {
  const lm = h.landmarks;
  if (lm.length < 21) return 'none';
  const wrist = lm[0];
  const palm = dist(wrist, lm[9]) || 1e-6;
  const [index, middle, ring, pinky] = FINGERS.map(([pip, tip]) => dist(wrist, lm[tip]) > dist(wrist, lm[pip]) * FINGER_RATIO);
  const thumb = dist(lm[4], lm[5]) > dist(lm[2], lm[5]) * THUMB_RATIO;

  if (middle && ring && pinky && dist(lm[4], lm[8]) < OK_TOUCH * palm) return 'ok';
  if (!index && !middle && !ring && !pinky) {
    const others = lm.filter((_, i) => i < 2 || i > 4); // every point but the thumb's upper joints
    const highest = Math.min(...others.map((p) => p.y));
    return thumb && lm[4].y < highest - THUMB_UP_MARGIN * palm ? 'thumbUp' : 'fist';
  }
  if (index && middle && ring && pinky) return thumb ? 'open' : 'other';
  if (pinky) {
    if (index && !middle && !ring) return 'rock';
    if (!index && !middle && !ring && thumb) return 'call';
    return 'other';
  }
  if (index && !middle && !ring) return 'one';
  if (index && middle && !ring) return 'two';
  if (index && middle && ring) return 'three';
  return 'other';
}

const SIGNS: ReadonlySet<HandSign> = new Set(['one', 'two', 'three', 'fist', 'open', 'rock', 'call', 'thumbUp', 'ok']);

/** One sign for the whole frame: a lone recognised hand gives its sign; two hands must agree (✌️✌️ is twoBoth). */
export function classifyFrame(hands: HandInput[]): FrameSign {
  const signs = hands.slice(0, 2).map(classifyHand).filter((s) => SIGNS.has(s)) as Exclude<HandSign, 'none' | 'other'>[];
  if (signs.length === 0) return 'none';
  if (signs.length === 1) return signs[0];
  if (signs[0] !== signs[1]) return 'none';
  if (signs[0] === 'two') return 'twoBoth';
  return signs[0];
}
