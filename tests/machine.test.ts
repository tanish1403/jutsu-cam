import { describe, expect, test } from 'vitest';
import { createMachine } from '../src/gestures/machine';
import type { Action } from '../src/gestures/signModel';
import type { MachineEvent, MachineOutput } from '../src/types';

type M = ReturnType<typeof createMachine>;

/** Steps the machine every 33 ms from `from` (inclusive) to `to` (inclusive). Returns all events and the last output. */
function run(m: M, action: Action | null, from: number, to: number, hasPlate = true) {
  const events: MachineEvent[] = [];
  let last!: MachineOutput;
  const step = (t: number) => {
    last = m.step(action, t, hasPlate);
    events.push(...last.events);
  };
  for (let t = from; t < to; t += 33) step(t);
  step(to);
  return { events, last };
}

/** Holds `action` for 500 ms from t0, then releases until t0 + 1600 (past the cooldown). */
const tap = (m: M, action: Action, t0: number, plate = true) => {
  const a = run(m, action, t0, t0 + 500, plate);
  const b = run(m, null, t0 + 533, t0 + 1600, plate);
  return { events: [...a.events, ...b.events], last: b.last };
};

const triggers = (events: MachineEvent[]) =>
  events.filter((e) => e.type === 'trigger').map((e) => (e as { effect: string }).effect);

describe('createMachine', () => {
  describe('holding', () => {
    test('a sign held for 500 ms fires exactly once', () => {
      const m = createMachine();
      const { events } = run(m, 'fireball', 0, 3000);
      expect(triggers(events)).toEqual(['fireball']);
    });
    test('400 ms is not enough', () => {
      const m = createMachine();
      const a = run(m, 'fireball', 0, 400);
      const b = run(m, null, 433, 1000);
      expect(triggers([...a.events, ...b.events])).toEqual([]);
    });
    test('a 100 ms dropout is forgiven; a 200 ms one resets the hold', () => {
      const m = createMachine();
      const ok = [run(m, 'fireball', 0, 300), run(m, null, 333, 399), run(m, 'fireball', 400, 650)];
      expect(triggers(ok.flatMap((r) => r.events))).toEqual(['fireball']);
      const m2 = createMachine();
      const bad = [run(m2, 'fireball', 0, 300), run(m2, null, 333, 499), run(m2, 'fireball', 500, 750)];
      expect(triggers(bad.flatMap((r) => r.events))).toEqual([]);
    });
    test('nothing is accepted during the 1 s cooldown', () => {
      const m = createMachine();
      run(m, 'fireball', 0, 500);
      expect(triggers(run(m, 'moon', 533, 1400).events)).toEqual([]);
      expect(triggers(run(m, 'moon', 1433, 2100).events)).toEqual(['moon']);
    });
    test('hold progress is about half way at 250 ms and 0 during the cooldown', () => {
      const m = createMachine();
      const half = run(m, 'moon', 0, 250);
      expect(half.last.hold.action).toBe('moon');
      expect(half.last.hold.progress).toBeCloseTo(0.5, 1);
      run(m, 'moon', 283, 500);
      expect(m.step('eyes', 700, true).hold.progress).toBe(0);
    });
  });

  describe('eyes', () => {
    test('the eye sign climbs 1 → 2 → 3 → 4 → 1, announcing each stage', () => {
      const m = createMachine();
      const stages: unknown[] = [];
      const events: MachineEvent[] = [];
      for (let i = 0; i < 5; i++) {
        const r = tap(m, 'eyes', i * 1700);
        stages.push(r.last.state.eye);
        events.push(...r.events);
      }
      expect(stages).toEqual([1, 2, 3, 4, 1]);
      expect(events.filter((e) => e.type === 'eyeStage').map((e) => (e as { stage: number }).stage)).toEqual([1, 2, 3, 4, 1]);
    });
    test('moon switches from a stage, turns off on repeat, and eyes go back to stage 1', () => {
      const m = createMachine();
      tap(m, 'eyes', 0);
      tap(m, 'eyes', 1700);
      expect(tap(m, 'moon', 3400).last.state.eye).toBe('moon');
      const off = tap(m, 'moon', 5100);
      expect(off.last.state.eye).toBe('none');
      expect(off.events).toContainEqual({ type: 'off', effect: 'moon' });
      tap(m, 'moon', 6800);
      expect(tap(m, 'eyes', 8500).last.state.eye).toBe(1);
    });
    test('eyesOff turns any eye mode off; with no eyes on it does nothing', () => {
      const m = createMachine();
      expect(tap(m, 'eyesOff', 0).events).toEqual([]);
      tap(m, 'eyes', 1700);
      const r = tap(m, 'eyesOff', 3400);
      expect(r.events).toContainEqual({ type: 'off', effect: 'eyes' });
      expect(r.last.state.eye).toBe('none');
      expect(tap(m, 'eyes', 5100).last.state.eye).toBe(1);
    });
    test('the palm that covered the eyes does not then cancel everything while it stays up', () => {
      const m = createMachine();
      tap(m, 'eyes', 0);
      tap(m, 'invisible', 1700);
      run(m, 'eyesOff', 3400, 3900);
      // Eyes are off, so the same palm now reads as 🖐 — it must not cancel until lowered.
      const held = run(m, 'cancel', 3933, 6000);
      expect(triggers(held.events)).toEqual([]);
      expect(held.last.state.body).toBe('invisible');
      run(m, null, 6033, 6400);
      expect(triggers(run(m, 'cancel', 6433, 7000).events)).toEqual(['cancel']);
    });
  });

  describe('body modes', () => {
    test('swap toggles on and off; the off needs no plate', () => {
      const m = createMachine();
      const on = tap(m, 'swap', 0);
      expect(triggers(on.events)).toEqual(['swap']);
      expect(on.last.state.body).toBe('swap');
      const off = tap(m, 'swap', 1700, false);
      expect(off.events).toContainEqual({ type: 'off', effect: 'swap' });
      expect(off.last.state.body).toBe('none');
    });
    test('swap without a plate asks for one, once', () => {
      const m = createMachine();
      const { events, last } = run(m, 'swap', 0, 3000, false);
      expect(events.filter((e) => e.type === 'needPlate')).toHaveLength(1);
      expect(last.state.body).toBe('none');
    });
    test('a new body mode replaces the current one and keeps the eyes', () => {
      const m = createMachine();
      tap(m, 'eyes', 0);
      tap(m, 'invisible', 1700);
      expect(tap(m, 'clones', 3400).last.state).toEqual({ eye: 1, body: 'clones' });
    });
    test('raven scatter while swap is on ends swap and plays the ravens', () => {
      const m = createMachine();
      tap(m, 'swap', 0);
      const r = tap(m, 'ravens', 1700);
      expect(triggers(r.events)).toEqual(['ravens']);
      expect(r.last.state.body).toBe('none');
    });
    test('vortex while invisible keeps invisibility (it only pauses)', () => {
      const m = createMachine();
      tap(m, 'invisible', 0);
      expect(tap(m, 'vortex', 1700).last.state.body).toBe('invisible');
    });
    test('shadow flame needs no plate and toggles', () => {
      const m = createMachine();
      expect(tap(m, 'shadowFlame', 0, false).last.state.body).toBe('shadowFlame');
      expect(tap(m, 'shadowFlame', 1700, false).last.state.body).toBe('none');
    });
  });

  test('cancel clears eyes and body', () => {
    const m = createMachine();
    tap(m, 'eyes', 0);
    tap(m, 'swap', 1700);
    const r = tap(m, 'cancel', 3400);
    expect(triggers(r.events)).toEqual(['cancel']);
    expect(r.last.state).toEqual({ eye: 'none', body: 'none' });
  });

  test('cancelBody clears the body and keeps the eyes; reset clears both', () => {
    const m = createMachine();
    tap(m, 'eyes', 0);
    tap(m, 'clones', 1700);
    m.cancelBody();
    expect(m.step(null, 3400, true).state).toEqual({ eye: 1, body: 'none' });
    m.reset();
    expect(m.step(null, 3500, true).state).toEqual({ eye: 'none', body: 'none' });
  });
});
