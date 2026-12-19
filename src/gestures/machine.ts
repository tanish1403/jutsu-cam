import type { Action, BodyMode, EyeStage, MachineEvent, MachineOutput, ModeState } from '../types';

export type MachineConfig = {
  holdMs: number;
  cooldownMs: number;
  graceMs: number;
};
export const DEFAULT_CONFIG: MachineConfig = { holdMs: 500, cooldownMs: 1000, graceMs: 150 };

/** Jutsu that need the captured empty room (turning them off never does). */
const PLATE_ACTIONS: ReadonlySet<Action> = new Set(['invisible', 'clones', 'swap', 'ravens', 'vortex']);
const BODY_ACTIONS: ReadonlySet<Action> = new Set(['invisible', 'clones', 'swap', 'shadowFlame']);

/**
 * Turns a stream of per-frame actions into effect triggers.
 * An action must be held for `holdMs` (short dropouts up to `graceMs` are forgiven), then nothing is accepted
 * for `cooldownMs`, and the action that fired is ignored until it has been released.
 * Eyes climb stages 1→4→1; body modes toggle; Raven Scatter and Vortex Step end Swap.
 */
export function createMachine(cfg: Partial<MachineConfig> = {}) {
  const c = { ...DEFAULT_CONFIG, ...cfg };
  let state: ModeState = { eye: 'none', body: 'none' };
  let holdAction: Action | null = null;
  let holdStart = 0;
  let lastSeen = 0;
  let fired = false;
  let cooldownUntil = -Infinity;
  // Actions that can't start a hold until released (absent > graceMs): the one that just fired, and after
  // palm-over-eyes also cancel, since the same palm reads as 🖐 once the eyes are off.
  let blocked = new Set<Action>();
  let blockedLastSeen = 0;

  const clearHold = () => {
    holdAction = null;
    fired = false;
  };

  function reset() {
    state = { eye: 'none', body: 'none' };
    clearHold();
    cooldownUntil = -Infinity;
    blocked = new Set();
  }

  function cancelBody() {
    state = { ...state, body: 'none' };
  }

  function done(t: number, block: Action[]) {
    blocked = new Set(block);
    blockedLastSeen = t;
    clearHold();
    cooldownUntil = t + c.cooldownMs;
  }

  function fire(action: Action, t: number, hasPlate: boolean, events: MachineEvent[]) {
    if (action === 'eyesOff') {
      if (state.eye === 'none') {
        // Nothing to turn off: just wait for the hand to move away.
        blocked = new Set(['eyesOff', 'cancel']);
        blockedLastSeen = t;
        clearHold();
        return;
      }
      state = { ...state, eye: 'none' };
      events.push({ type: 'off', effect: 'eyes' });
      done(t, ['eyesOff', 'cancel']);
      return;
    }
    if (action === 'eyes') {
      const stage: EyeStage = typeof state.eye === 'number' ? (((state.eye % 4) + 1) as EyeStage) : 1;
      state = { ...state, eye: stage };
      events.push({ type: 'trigger', effect: 'eyes' }, { type: 'eyeStage', stage });
      done(t, [action]);
      return;
    }
    if (action === 'moon') {
      if (state.eye === 'moon') {
        state = { ...state, eye: 'none' };
        events.push({ type: 'off', effect: 'moon' });
      } else {
        state = { ...state, eye: 'moon' };
        events.push({ type: 'trigger', effect: 'moon' });
      }
      done(t, [action]);
      return;
    }
    if (BODY_ACTIONS.has(action) && state.body === action) {
      state = { ...state, body: 'none' };
      events.push({ type: 'off', effect: action });
      done(t, [action]);
      return;
    }
    if (PLATE_ACTIONS.has(action) && !hasPlate) {
      events.push({ type: 'needPlate' });
      done(t, [action]);
      return;
    }
    if (BODY_ACTIONS.has(action)) state = { ...state, body: action as BodyMode };
    else if (action === 'cancel') state = { eye: 'none', body: 'none' };
    else if ((action === 'ravens' || action === 'vortex') && state.body === 'swap') state = { ...state, body: 'none' };
    events.push({ type: 'trigger', effect: action });
    done(t, [action]);
  }

  function step(raw: Action | null, t: number, hasPlate: boolean): MachineOutput {
    const events: MachineEvent[] = [];
    let action = raw;
    if (blocked.size > 0) {
      if (action && blocked.has(action)) {
        blockedLastSeen = t;
        action = null;
      } else if (t - blockedLastSeen > c.graceMs) blocked = new Set();
    }
    const out = (): MachineOutput => ({
      state,
      events,
      hold: {
        action: holdAction,
        progress: holdAction === null || t < cooldownUntil ? 0 : Math.min(1, (t - holdStart) / c.holdMs),
      },
    });

    if (t < cooldownUntil) {
      clearHold();
      return out();
    }

    // Track how long the current action has been held, forgiving short dropouts.
    if (action !== null && action === holdAction) {
      lastSeen = t;
    } else if (holdAction === null || t - lastSeen > c.graceMs) {
      holdAction = action;
      holdStart = t;
      lastSeen = t;
      fired = false;
    }

    // Only fire on a frame where the action is actually present, never during a forgiven dropout.
    if (holdAction !== null && action === holdAction && !fired && t - holdStart >= c.holdMs) {
      fired = true;
      fire(holdAction, t, hasPlate, events);
    }
    return out();
  }

  return { step, reset, cancelBody };
}
