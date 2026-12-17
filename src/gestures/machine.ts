import type { EffectName, FrameSign, MachineEvent, MachineOutput, ModeState } from '../types';
import { matchCombo } from './combos';

export type MachineConfig = {
  holdMs: number;
  cooldownMs: number;
  fistOpenWindowMs: number;
  graceMs: number;
  sealMs: number;
  stepHoldMs: number;
};
export const DEFAULT_CONFIG: MachineConfig = {
  holdMs: 500,
  cooldownMs: 1000,
  fistOpenWindowMs: 1000,
  graceMs: 150,
  sealMs: 6000,
  stepHoldMs: 300,
};

const STEP_SIGNS: ReadonlySet<FrameSign> = new Set(['one', 'two', 'three', 'fist']);
const PLATE_EFFECTS: ReadonlySet<EffectName> = new Set(['invisible', 'clones', 'substitution', 'ravens', 'vortex']);

/**
 * Turns a stream of per-frame signs into effect triggers.
 * A sign must be held for `holdMs` (short dropouts up to `graceMs` are forgiven).
 * After any trigger nothing is accepted for `cooldownMs`.
 * A held fist "arms" substitution: an open palm within `fistOpenWindowMs` of the fist fires it at once.
 * Both palms held start a seal: for `sealMs`, single signs are suspended and three quick steps (each held
 * `stepHoldMs`) fire a combo. A step that fits no combo is ignored (sealMiss), so a misread doesn't spoil the seal.
 * During a seal, steps come from `sealSign` (see classifySealStep) so the other palm may stay up.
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
  // Seal mode
  let sealUntil = -Infinity;
  let steps: FrameSign[] = [];
  let stepSign: FrameSign = 'none';
  let stepStart = 0;
  let stepLastSeen = 0;
  const sealActive = (t: number) => t < sealUntil;
  const endSeal = () => {
    sealUntil = -Infinity;
    steps = [];
    stepSign = 'none';
  };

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
    endSeal();
  }

  function cancelBody() {
    state = { ...state, body: 'none' };
  }

  /** Applies an effect (or asks for a room plate) and starts the cooldown. */
  function fire(effect: EffectName, t: number, hasPlate: boolean, events: MachineEvent[], blockSign: FrameSign = holdSign) {
    const needsPlate = PLATE_EFFECTS.has(effect);
    const slot = effect === 'ember' || effect === 'storm' ? 'eye' : effect === 'invisible' || effect === 'clones' || effect === 'shadowFlame' ? 'body' : null;
    if (slot && state[slot] === effect) {
      // Toggle: the sign of an active mode turns it off (never needs the plate).
      events.push({ type: 'off', effect });
      state = { ...state, [slot]: 'none' };
    } else if (needsPlate && !hasPlate) {
      events.push({ type: 'needPlate' });
    } else {
      events.push({ type: 'trigger', effect });
      if (effect === 'ember' || effect === 'storm') state = { ...state, eye: effect };
      else if (effect === 'invisible' || effect === 'clones' || effect === 'shadowFlame') state = { ...state, body: effect };
      else if (effect === 'cancel') state = { eye: 'none', body: 'none' };
    }
    blocked = effect === 'substitution' ? 'open' : blockSign;
    blockedLastSeen = t;
    armed = false;
    clearHold();
    cooldownUntil = t + c.cooldownMs;
  }

  const SIGN_EFFECT: Partial<Record<FrameSign, EffectName>> = {
    two: 'ember',
    three: 'storm',
    one: 'invisible',
    twoBoth: 'clones',
    open: 'cancel',
  };

  function step(rawSign: FrameSign, t: number, hasPlate: boolean, sealSign?: FrameSign): MachineOutput {
    const events: MachineEvent[] = [];
    let sign = sealUntil !== -Infinity ? (sealSign ?? (rawSign === 'twoBoth' ? 'two' : rawSign)) : rawSign;
    if (blocked !== 'none') {
      if (sign === blocked) {
        blockedLastSeen = t;
        sign = 'none';
      } else if (t - blockedLastSeen > c.graceMs) blocked = 'none';
    }
    const out = (): MachineOutput => ({
      state,
      events,
      seal: { active: sealActive(t), steps: [...steps], remainingMs: Math.max(0, sealUntil - t) },
      hold: {
        sign: holdSign,
        progress: holdSign === 'none' || t < cooldownUntil ? 0 : Math.min(1, (t - holdStart) / c.holdMs),
      },
    });

    if (t < cooldownUntil) {
      clearHold();
      return out();
    }

    if (sealUntil !== -Infinity) {
      if (!sealActive(t)) {
        // Time ran out.
        endSeal();
        events.push({ type: 'sealFail' });
        cooldownUntil = t + c.cooldownMs;
        return out();
      }
      sealStep(sign, t, hasPlate, events);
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
      if (holdSign === 'openBoth') {
        // Start a seal.
        events.push({ type: 'sealStart' });
        sealUntil = t + c.sealMs;
        steps = [];
        stepSign = 'none';
        blocked = 'openBoth';
        blockedLastSeen = t;
        clearHold();
      } else if (holdSign === 'fist') {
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

  /** One frame inside a seal: register steps (each held stepHoldMs, released before repeating) and match combos. */
  function sealStep(sign: FrameSign, t: number, hasPlate: boolean, events: MachineEvent[]) {
    if (STEP_SIGNS.has(sign)) {
      if (sign === stepSign) stepLastSeen = t;
      else if (stepSign === 'none' || t - stepLastSeen > c.graceMs) {
        stepSign = sign;
        stepStart = t;
        stepLastSeen = t;
      }
    } else if (stepSign !== 'none' && t - stepLastSeen > c.graceMs) stepSign = 'none';

    if (stepSign === 'none' || sign !== stepSign || t - stepStart < c.stepHoldMs) return;

    const done = stepSign;
    blocked = done; // must be released before it counts again
    blockedLastSeen = t;
    stepSign = 'none';
    const m = matchCombo([...steps, done]);
    if (m.status === 'fail') {
      events.push({ type: 'sealMiss', sign: done });
      return;
    }
    steps.push(done);
    events.push({ type: 'sealStep', steps: [...steps] });
    if (m.status === 'match') {
      endSeal();
      fire(m.combo.effect, t, hasPlate, events, done);
    }
  }

  return { step, reset, cancelBody };
}
