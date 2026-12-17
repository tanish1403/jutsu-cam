import type { Pt } from '../../types';

const EMIT_MS = 3000;
const END_MS = 3600; // emitting stops at 3000 ms; leftover flames are drawn until they die (see fireball.ts)

/** Fire Breath timeline: emit for 3 s, then let the flames die out. */
export function fireballPhase(elapsedMs: number): { emitting: boolean; done: boolean } {
  return { emitting: elapsedMs < EMIT_MS, done: elapsedMs >= END_MS };
}

/** The point between the inner lips (face landmarks 13 and 14), or null without a full face mesh. */
export function mouthPoint(face: Pt[]): Pt | null {
  if (face.length < 478) return null;
  return { x: (face[13].x + face[14].x) / 2, y: (face[13].y + face[14].y) / 2 };
}

/** Caps a fire particle's size (px): huge point sprites cost too much on phones, and GPUs clamp them anyway. */
export function clampFireSize(sizePx: number, screenH: number, maxPointPx: number): number {
  return Math.min(sizePx, screenH * 0.5, maxPointPx);
}
