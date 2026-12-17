const LOG_MS = 1000;
const END_MS = 2500;
const SHIFT = 0.25;

/** Substitution timeline. offsetX is unsigned (fraction of screen width); the caller applies the side. */
export function substitutionPhase(elapsedMs: number): { phase: 'log' | 'return' | 'done'; offsetX: number } {
  if (elapsedMs < LOG_MS) return { phase: 'log', offsetX: 0 };
  if (elapsedMs >= END_MS) return { phase: 'done', offsetX: 0 };
  const k = (elapsedMs - LOG_MS) / (END_MS - LOG_MS);
  const ease = 1 - Math.pow(1 - k, 3); // ease-out cubic
  return { phase: 'return', offsetX: SHIFT * (1 - ease) };
}
