/**
 * MediaPipe's video mode rejects a timestamp that is not larger than the previous one *for that model*.
 * Each model gets its own clock so extra calls (e.g. an immediate segmentation on substitution) can't go backwards.
 */
export function createClock() {
  let last = -Infinity;
  return {
    next(ts: number): number {
      last = Math.max(ts, last + 1);
      return last;
    },
  };
}
