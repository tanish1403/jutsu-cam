type OneShot = { active(): boolean; cancel(): void };

/** One-shot effects share the "hide the user" uniform, so only one may run at a time. */
export function createExclusive<K extends string>(effects: Record<K, OneShot>) {
  return {
    /** Cancels every running effect except `keep`. */
    cancelOthers(keep: K) {
      for (const k of Object.keys(effects) as K[]) if (k !== keep && effects[k].active()) effects[k].cancel();
    },
  };
}
