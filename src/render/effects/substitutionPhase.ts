const RETURN_MS = 1500;
const SHIFT = 0.25;

/**
 * Swap timeline. `sinceEndMs` is null while Swap is on (the crate stays), then the time since it was turned off.
 * offsetX is unsigned (fraction of screen width); the caller applies the side.
 */
export function substitutionPhase(sinceEndMs: number | null): { phase: 'decoy' | 'return' | 'done'; offsetX: number } {
  if (sinceEndMs === null) return { phase: 'decoy', offsetX: 0 };
  if (sinceEndMs >= RETURN_MS) return { phase: 'done', offsetX: 0 };
  const k = Math.max(0, sinceEndMs) / RETURN_MS;
  const ease = 1 - Math.pow(1 - k, 3); // ease-out cubic
  return { phase: 'return', offsetX: SHIFT * (1 - ease) };
}
