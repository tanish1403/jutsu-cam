/** Detects two taps within `windowMs` (used to leave Meeting mode on touch screens). */
export function createDoubleTap(windowMs: number) {
  let last = -Infinity;
  return {
    /** Returns true when this tap completes a double tap. */
    tap(tMs: number): boolean {
      if (tMs - last <= windowMs) {
        last = -Infinity;
        return true;
      }
      last = tMs;
      return false;
    },
  };
}
