const DECOY_MS = 1000;
const END_MS = 2500;
const SHIFT = 0.25;

/** Substitution timeline. offsetX is unsigned (fraction of screen width); the caller applies the side. */
export function substitutionPhase(elapsedMs: number): { phase: 'decoy' | 'return' | 'done'; offsetX: number } {
  if (elapsedMs < DECOY_MS) return { phase: 'decoy', offsetX: 0 };
  if (elapsedMs >= END_MS) return { phase: 'done', offsetX: 0 };
  const k = (elapsedMs - DECOY_MS) / (END_MS - DECOY_MS);
  const ease = 1 - Math.pow(1 - k, 3); // ease-out cubic
  return { phase: 'return', offsetX: SHIFT * (1 - ease) };
}
