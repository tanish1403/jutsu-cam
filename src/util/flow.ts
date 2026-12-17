/** Wraps an async function so overlapping calls share the run already in progress. */
export function singleFlight(fn: () => Promise<void>): () => Promise<void> {
  let running: Promise<void> | null = null;
  return () => {
    running ??= fn().finally(() => {
      running = null;
    });
    return running;
  };
}

/** Remembers the last size it saw; `changed` is true when a new size differs from it. */
export function createSizeWatcher() {
  let w = -1;
  let h = -1;
  return {
    changed(nw: number, nh: number): boolean {
      const diff = w >= 0 && (nw !== w || nh !== h);
      w = nw;
      h = nh;
      return diff;
    },
  };
}
