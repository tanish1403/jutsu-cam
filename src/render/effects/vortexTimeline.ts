const IN_END = 1200;
const PAUSE_END = 1800;
const END = 3000;
const easeInCubic = (k: number) => k * k * k;
const easeOutCubic = (k: number) => 1 - (1 - k) ** 3;
const clamp01 = (k: number) => Math.min(1, Math.max(0, k));

/**
 * Vortex Step timeline. twist: how strongly the user is swirled and pulled toward the centre (0..1);
 * hide: how much of the user is replaced by the empty room (0..1).
 */
export function vortexTimeline(elapsedMs: number): { twist: number; hide: number; done: boolean } {
  const e = elapsedMs;
  if (e >= END) return { twist: 0, hide: 0, done: true };
  if (e < IN_END) return { twist: easeInCubic(e / IN_END), hide: clamp01((e - 900) / 300), done: false };
  if (e < PAUSE_END) return { twist: 0, hide: 1, done: false };
  return { twist: 1 - easeOutCubic((e - PAUSE_END) / (END - PAUSE_END)), hide: 1 - clamp01((e - PAUSE_END) / 300), done: false };
}
