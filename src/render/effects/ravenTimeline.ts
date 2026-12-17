const BURST_END = 1000;
const GONE_END = 2000;
const END = 3500;
const HIDE_IN = 300; // the user dissolves over the first 300 ms
const SHOW_FROM = 3200; // and reappears over the last 300 ms

/** Raven Scatter timeline. hide: how much of the user is replaced by the empty room (0..1). */
export function ravenTimeline(elapsedMs: number): { phase: 'burst' | 'gone' | 'return' | 'done'; hide: number } {
  if (elapsedMs >= END) return { phase: 'done', hide: 0 };
  const hide = elapsedMs < HIDE_IN ? elapsedMs / HIDE_IN : elapsedMs < SHOW_FROM ? 1 : 1 - (elapsedMs - SHOW_FROM) / (END - SHOW_FROM);
  const phase = elapsedMs < BURST_END ? 'burst' : elapsedMs < GONE_END ? 'gone' : 'return';
  return { phase, hide };
}
