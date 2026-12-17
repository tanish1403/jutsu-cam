import type { EffectName, FrameSign, MachineEvent, MachineOutput, ModeState } from '../types';

export type MachineConfig = { holdMs: number; cooldownMs: number; fistOpenWindowMs: number; graceMs: number };
export const DEFAULT_CONFIG: MachineConfig = { holdMs: 500, cooldownMs: 1000, fistOpenWindowMs: 1000, graceMs: 150 };

/**
 * Turns a stream of per-frame signs into effect triggers.
 * A sign must be held for `holdMs` (short dropouts up to `graceMs` are forgiven).
 * After any trigger nothing is accepted for `cooldownMs`.
 * A held fist "arms" substitution: an open palm within `fistOpenWindowMs` of the fist fires it at once.
 */
export function createMachine(cfg: Partial<MachineConfig> = {}) {
  const c = { ...DEFAULT_CONFIG, ...cfg };
  let state: ModeState = { eye: 'none', body: 'none' };
  let holdSign: FrameSign = 'none';
  let holdStart = 0;
  let lastSeen = 0;
  let fired = false;
  let cooldownUntil = -Infinity;
  let armed = false;
  let fistLastSeen = 0;
  // The sign that last fired can't start a new hold until it has been released (absent > graceMs),
  // so holding a sign — or keeping the palm up after substitution — never re-triggers.
  let blocked: FrameSign = 'none';
  let blockedLastSeen = 0;

  const clearHold = () => {
    holdSign = 'none';
    fired = false;
  };

  function reset() {
    state = { eye: 'none', body: 'none' };
    clearHold();
    cooldownUntil = -Infinity;
    armed = false;
    blocked = 'none';
  }

  function cancelBody() {
    state = { ...state, body: 'none' };
  }

  /** Applies an effect (or asks for a room plate) and starts the cooldown. */
  function fire(effect: EffectName, t: number, hasPlate: boolean, events: MachineEvent[]) {
    const needsPlate = effect === 'invisible' || effect === 'clones' || effect === 'substitution';
    const slot = effect === 'sharingan' || effect === 'rinnegan' ? 'eye' : effect === 'invisible' || effect === 'clones' || effect === 'amaterasu' ? 'body' : null;
    if (slot && state[slot] === effect) {
      // Toggle: the sign of an active mode turns it off (never needs the plate).
      events.push({ type: 'off', effect });
      state = { ...state, [slot]: 'none' };
    } else if (needsPlate && !hasPlate) {
      events.push({ type: 'needPlate' });
    } else {
      events.push({ type: 'trigger', effect });
      if (effect === 'sharingan' || effect === 'rinnegan') state = { ...state, eye: effect };
      else if (effect === 'invisible' || effect === 'clones') state = { ...state, body: effect };
      else if (effect === 'cancel') state = { eye: 'none', body: 'none' };
    }
    blocked = effect === 'substitution' ? 'open' : holdSign;
    blockedLastSeen = t;
    armed = false;
    clearHold();
    cooldownUntil = t + c.cooldownMs;
  }

  const SIGN_EFFECT: Partial<Record<FrameSign, EffectName>> = {
    two: 'sharingan',
    three: 'rinnegan',
    one: 'invisible',
    twoBoth: 'clones',
    open: 'cancel',
  };

  function step(rawSign: FrameSign, t: number, hasPlate: boolean): MachineOutput {
    const events: MachineEvent[] = [];
    let sign = rawSign;
    if (blocked !== 'none') {
      if (sign === blocked) {
        blockedLastSeen = t;
        sign = 'none';
      } else if (t - blockedLastSeen > c.graceMs) blocked = 'none';
    }
    const out = (): MachineOutput => ({
      state,
      events,
      seal: { active: false, steps: [], remainingMs: 0 },
      hold: {
        sign: holdSign,
        progress: holdSign === 'none' || t < cooldownUntil ? 0 : Math.min(1, (t - holdStart) / c.holdMs),
      },
    });

    if (t < cooldownUntil) {
      clearHold();
      return out();
    }

    // Substitution: fist (armed) → open palm.
    if (armed) {
      if (sign === 'fist') fistLastSeen = t;
      else if (t - fistLastSeen > c.fistOpenWindowMs) armed = false;
      else if (sign === 'open') {
        fire('substitution', t, hasPlate, events);
        return out();
      }
    }

    // Track how long the current sign has been held, forgiving short dropouts.
    if (sign !== 'none' && sign === holdSign) {
      lastSeen = t;
    } else if (holdSign === 'none' || t - lastSeen > c.graceMs) {
      holdSign = sign;
      holdStart = t;
      lastSeen = t;
      fired = false;
    }

    // Only fire on a frame where the sign is actually visible, never during a forgiven dropout.
    if (holdSign !== 'none' && sign === holdSign && !fired && t - holdStart >= c.holdMs) {
      if (holdSign === 'fist') {
        fired = true;
        armed = true;
        fistLastSeen = t;
      } else {
        const effect = SIGN_EFFECT[holdSign];
        if (effect) fire(effect, t, hasPlate, events);
      }
    }
    return out();
  }

  return { step, reset, cancelBody };
}
