import type { FrameSign, HandInput, HandSign, Pt } from '../types';

/** A finger counts as extended when its tip is this much farther from the wrist than its PIP joint. */
const FINGER_RATIO = 1.15;
/** The thumb counts as extended when its tip is this much farther from the index knuckle than the thumb's own knuckle is. */
const THUMB_RATIO = 1.2;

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
  const [index, middle, ring, pinky] = FINGERS.map(([pip, tip]) => dist(wrist, lm[tip]) > dist(wrist, lm[pip]) * FINGER_RATIO);
  const thumb = dist(lm[4], lm[5]) > dist(lm[2], lm[5]) * THUMB_RATIO;

  if (!index && !middle && !ring && !pinky) return 'fist';
  if (index && middle && ring && pinky) return thumb ? 'open' : 'other';
  if (pinky) return 'other';
  if (index && !middle && !ring) return 'one';
  if (index && middle && !ring) return 'two';
  if (index && middle && ring) return 'three';
  return 'other';
}

const SIGNS: ReadonlySet<HandSign> = new Set(['one', 'two', 'three', 'fist', 'open']);

export function classifyFrame(hands: HandInput[]): FrameSign {
  const signs = hands.slice(0, 2).map(classifyHand).filter((s) => SIGNS.has(s)) as Exclude<HandSign, 'none' | 'other'>[];
  if (signs.length === 0) return 'none';
  if (signs.length === 1) return signs[0];
  if (signs[0] !== signs[1]) return 'none';
  if (signs[0] === 'two') return 'twoBoth';
  if (signs[0] === 'open') return 'openBoth';
  return signs[0];
}

const STEP_SIGNS: ReadonlySet<HandSign> = new Set(['one', 'two', 'three', 'fist']);

/**
 * The seal step shown by either hand. Unlike classifyFrame, the other hand may stay up as an open palm
 * (people often lower only one hand after 🙌), and both hands making the same sign count once.
 */
export function classifySealStep(hands: HandInput[]): FrameSign {
  const signs = new Set(hands.slice(0, 2).map(classifyHand).filter((s) => STEP_SIGNS.has(s)));
  return signs.size === 1 ? ([...signs][0] as FrameSign) : 'none';
}
