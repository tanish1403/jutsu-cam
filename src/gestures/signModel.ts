import type { HandInput } from '../types';

/** Everything a sign can do. `eyesOff` is the palm-over-eyes gesture and can't be recorded. */
export const ACTIONS = [
  'eyes',
  'moon',
  'eyesOff',
  'invisible',
  'clones',
  'swap',
  'shadowFlame',
  'fireball',
  'ravens',
  'vortex',
  'cancel',
] as const;
export type Action = (typeof ACTIONS)[number];

export type Recording = { hands: 1 | 2; samples: number[][] };
export type SignStore = { version: 1; signs: Partial<Record<Action, Recording>> };

/** Largest RMS point distance (in palm sizes) at which a frame still counts as a recorded sign. */
export const MATCH_THRESHOLD = 0.2;
const MAX_SAMPLES = 40;
const MIN_FRAMES = 10;
const ONE = 42;
const TWO = 86;

const palmSize = (h: HandInput) => Math.hypot(h.landmarks[9].x - h.landmarks[0].x, h.landmarks[9].y - h.landmarks[0].y) || 1e-6;

/**
 * Hand shape as numbers: each hand's 21 points relative to its wrist, divided by its palm size
 * (so position and distance from the camera don't matter). Two hands are ordered left to right and
 * followed by the wrist-to-wrist vector over the mean palm size. Null when no usable hand is in view.
 */
export function handFeatures(hands: HandInput[]): number[] | null {
  const hs = hands.filter((h) => h.landmarks.length >= 21).slice(0, 2);
  if (hs.length === 0) return null;
  hs.sort((a, b) => a.landmarks[0].x - b.landmarks[0].x);
  const out: number[] = [];
  for (const h of hs) {
    const w = h.landmarks[0];
    const s = palmSize(h);
    for (let i = 0; i < 21; i++) out.push((h.landmarks[i].x - w.x) / s, (h.landmarks[i].y - w.y) / s);
  }
  if (hs.length === 2) {
    const s = (palmSize(hs[0]) + palmSize(hs[1])) / 2;
    out.push((hs[1].landmarks[0].x - hs[0].landmarks[0].x) / s, (hs[1].landmarks[0].y - hs[0].landmarks[0].y) / s);
  }
  return out;
}

/** Root-mean-square distance between matching points; Infinity when the hand counts differ. */
export function featureDistance(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) return Infinity;
  let sum = 0;
  for (let i = 0; i < a.length; i += 2) sum += (a[i] - b[i]) ** 2 + (a[i + 1] - b[i + 1]) ** 2;
  return Math.sqrt(sum / (a.length / 2));
}

/** The nearest recorded sign within `threshold`, trying the whole frame and then each hand alone. */
export function matchSign(
  store: SignStore,
  hands: HandInput[],
  threshold = MATCH_THRESHOLD,
): { action: Action; distance: number } | null {
  const candidates: number[][] = [];
  const all = handFeatures(hands);
  if (all) candidates.push(all);
  if (hands.length >= 2) for (const h of hands.slice(0, 2)) candidates.push(handFeatures([h])!);
  let best: { action: Action; distance: number } | null = null;
  for (const [action, rec] of Object.entries(store.signs) as [Action, Recording][]) {
    for (const c of candidates) {
      if (c.length !== rec.samples[0]?.length) continue;
      for (const s of rec.samples) {
        const d = featureDistance(c, s);
        if (d <= threshold && (!best || d < best.distance)) best = { action, distance: d };
      }
    }
  }
  return best;
}

/** Turns recorded frames into a sign: the usual hand count, at most 40 evenly spread samples. Null if too few frames had hands. */
export function buildRecording(frames: HandInput[][]): Recording | null {
  const withHands = frames.filter((f) => f.length > 0);
  const twos = withHands.filter((f) => f.length >= 2).length;
  const hands: 1 | 2 = twos > withHands.length / 2 ? 2 : 1;
  const kept = withHands.filter((f) => Math.min(2, f.length) === hands);
  if (kept.length < MIN_FRAMES) return null;
  const n = Math.min(MAX_SAMPLES, kept.length);
  const samples: number[][] = [];
  for (let i = 0; i < n; i++) samples.push(handFeatures(kept[Math.floor((i * kept.length) / n)])!);
  return { hands, samples };
}

const EMPTY = (): SignStore => ({ version: 1, signs: {} });

/** Reads saved signs; anything unreadable, foreign or malformed is dropped rather than trusted. */
export function loadStore(raw: string | null): SignStore {
  let data: unknown;
  try {
    data = raw ? JSON.parse(raw) : null;
  } catch {
    return EMPTY();
  }
  const d = data as { version?: unknown; signs?: unknown } | null;
  if (!d || typeof d !== 'object' || d.version !== 1 || !d.signs || typeof d.signs !== 'object') return EMPTY();
  const store = EMPTY();
  for (const action of ACTIONS) {
    if (action === 'eyesOff') continue;
    const rec = (d.signs as Record<string, unknown>)[action] as { hands?: unknown; samples?: unknown } | undefined;
    if (!rec || (rec.hands !== 1 && rec.hands !== 2) || !Array.isArray(rec.samples) || rec.samples.length === 0) continue;
    const len = rec.hands === 1 ? ONE : TWO;
    const ok = rec.samples.every(
      (s) => Array.isArray(s) && s.length === len && s.every((v) => typeof v === 'number' && Number.isFinite(v)),
    );
    if (ok) store.signs[action] = { hands: rec.hands, samples: rec.samples as number[][] };
  }
  return store;
}

/**
 * The action most of a new recording's frames would already trigger (another recorded sign, or a default
 * via `defaultOf`), or null. A sign's own earlier recording doesn't count.
 */
export function conflictWith(
  store: SignStore,
  forAction: Action,
  _rec: Recording,
  frames: HandInput[][],
  defaultOf: (hands: HandInput[]) => Action | null,
): Action | null {
  const others: SignStore = { version: 1, signs: { ...store.signs } };
  delete others.signs[forAction];
  const counts = new Map<Action, number>();
  let total = 0;
  for (const f of frames) {
    if (f.length === 0) continue;
    total++;
    const a = matchSign(others, f)?.action ?? defaultOf(f);
    if (a && a !== forAction) counts.set(a, (counts.get(a) ?? 0) + 1);
  }
  let best: Action | null = null;
  let bestN = 0;
  for (const [a, n] of counts) if (n > bestN) [best, bestN] = [a, n];
  return best && bestN > total / 2 ? best : null;
}
