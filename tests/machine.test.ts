import { describe, expect, test } from 'vitest';
import { createMachine } from '../src/gestures/machine';
import type { FrameSign, MachineEvent, MachineOutput } from '../src/types';

type M = ReturnType<typeof createMachine>;

/** Steps the machine every 33 ms from `from` (inclusive) to `to` (inclusive). Returns all events and the last output. */
function run(m: M, sign: FrameSign, from: number, to: number, hasPlate = true) {
  const events: MachineEvent[] = [];
  let last!: MachineOutput;
  const step = (t: number) => {
    last = m.step(sign, t, hasPlate);
    events.push(...last.events);
  };
  for (let t = from; t < to; t += 33) step(t);
  step(to);
  return { events, last };
}

const triggers = (events: MachineEvent[]) =>
  events.filter((e) => e.type === 'trigger').map((e) => (e as { effect: string }).effect);

describe('createMachine', () => {
  test('two held for 500 ms triggers sharingan exactly once', () => {
    const m = createMachine();
    const { events, last } = run(m, 'two', 0, 500);
    expect(triggers(events)).toEqual(['sharingan']);
    expect(last.state.eye).toBe('sharingan');
  });

  test('two held for only 400 ms does not trigger', () => {
    const m = createMachine();
    const a = run(m, 'two', 0, 400);
    const b = run(m, 'none', 433, 1000);
    expect(triggers([...a.events, ...b.events])).toEqual([]);
  });

  test('a 100 ms dropout inside the hold is forgiven', () => {
    const m = createMachine();
    const a = run(m, 'two', 0, 300);
    const b = run(m, 'none', 333, 399);
    const c = run(m, 'two', 400, 650);
    expect(triggers([...a.events, ...b.events, ...c.events])).toEqual(['sharingan']);
  });

  test('a 200 ms dropout resets the hold', () => {
    const m = createMachine();
    const a = run(m, 'two', 0, 300);
    const b = run(m, 'none', 333, 499);
    const c = run(m, 'two', 500, 750);
    expect(triggers([...a.events, ...b.events, ...c.events])).toEqual([]);
  });

  test('a new eye sign replaces the current eye mode after the cooldown', () => {
    const m = createMachine();
    run(m, 'two', 0, 500);
    const { last } = run(m, 'three', 1500, 2000);
    expect(last.state.eye).toBe('rinnegan');
  });

  test('twoBoth turns clones on and keeps the eye mode', () => {
    const m = createMachine();
    run(m, 'two', 0, 500);
    const { events, last } = run(m, 'twoBoth', 1500, 2000);
    expect(triggers(events)).toEqual(['clones']);
    expect(last.state).toEqual({ eye: 'sharingan', body: 'clones' });
  });

  test('a body sign without a room plate asks for one and changes nothing', () => {
    const m = createMachine();
    const { events, last } = run(m, 'one', 0, 500, false);
    expect(events).toContainEqual({ type: 'needPlate' });
    expect(triggers(events)).toEqual([]);
    expect(last.state.body).toBe('none');
  });

  test('no sign is accepted during the 1 s cooldown', () => {
    const m = createMachine();
    run(m, 'two', 0, 500);
    const during = run(m, 'three', 533, 1400);
    expect(triggers(during.events)).toEqual([]);
    const after = run(m, 'three', 1433, 2100);
    expect(triggers(after.events)).toEqual(['rinnegan']);
  });

  test('fist held then open palm within 1 s fires substitution on that frame', () => {
    const m = createMachine();
    const fist = run(m, 'fist', 0, 500);
    expect(triggers(fist.events)).toEqual([]);
    run(m, 'none', 533, 767);
    const out = m.step('open', 800, true);
    expect(triggers(out.events)).toEqual(['substitution']);
  });

  test('fist then open palm too late is a cancel, not substitution', () => {
    const m = createMachine();
    run(m, 'two', 0, 500); // eye on
    run(m, 'fist', 1500, 2000);
    run(m, 'none', 2033, 3199);
    const { events, last } = run(m, 'open', 3200, 3700);
    expect(triggers(events)).toEqual(['cancel']);
    expect(last.state).toEqual({ eye: 'none', body: 'none' });
  });

  test('substitution without a plate asks for one', () => {
    const m = createMachine();
    run(m, 'fist', 0, 500, false);
    const out = m.step('open', 600, false);
    expect(out.events).toEqual([{ type: 'needPlate' }]);
  });

  test('open palm held with no fist cancels everything', () => {
    const m = createMachine();
    run(m, 'two', 0, 500);
    run(m, 'one', 1500, 2000);
    const { events, last } = run(m, 'open', 3000, 3500);
    expect(triggers(events)).toEqual(['cancel']);
    expect(last.state).toEqual({ eye: 'none', body: 'none' });
  });

  test('cancelBody clears the body mode and keeps the eye mode', () => {
    const m = createMachine();
    run(m, 'two', 0, 500);
    run(m, 'twoBoth', 1500, 2000);
    m.cancelBody();
    expect(m.step('none', 3000, true).state).toEqual({ eye: 'sharingan', body: 'none' });
  });

  test('reset returns to no modes', () => {
    const m = createMachine();
    run(m, 'two', 0, 500);
    m.reset();
    expect(m.step('none', 600, true).state).toEqual({ eye: 'none', body: 'none' });
  });

  test('a sign held for 3 s fires only once', () => {
    const m = createMachine();
    const { events } = run(m, 'two', 0, 3000);
    expect(triggers(events)).toEqual(['sharingan']);
  });

  test('a sign acts again after it was released (here: toggles off)', () => {
    const m = createMachine();
    run(m, 'two', 0, 1200);
    run(m, 'none', 1233, 1600);
    const { events } = run(m, 'two', 1633, 2200);
    expect(events).toEqual([{ type: 'off', effect: 'sharingan' }]);
  });

  test('keeping the palm up after substitution does not cancel', () => {
    const m = createMachine();
    run(m, 'two', 0, 500); // eye on
    run(m, 'fist', 1500, 2000);
    const sub = m.step('open', 2100, true);
    expect(triggers(sub.events)).toEqual(['substitution']);
    const { events, last } = run(m, 'open', 2133, 4500);
    expect(triggers(events)).toEqual([]);
    expect(last.state.eye).toBe('sharingan');
  });

  test('holding a body sign without a plate prompts only once', () => {
    const m = createMachine();
    const { events } = run(m, 'one', 0, 3000, false);
    expect(events.filter((e) => e.type === 'needPlate')).toHaveLength(1);
  });

  test('two again after release turns sharingan off', () => {
    const m = createMachine();
    run(m, 'two', 0, 500);
    run(m, 'none', 533, 1600);
    const { events, last } = run(m, 'two', 1633, 2200);
    expect(events).toContainEqual({ type: 'off', effect: 'sharingan' });
    expect(last.state.eye).toBe('none');
  });

  test('twoBoth again turns clones off without a plate', () => {
    const m = createMachine();
    run(m, 'twoBoth', 0, 500, true);
    run(m, 'none', 533, 1600, false);
    const { events, last } = run(m, 'twoBoth', 1633, 2200, false);
    expect(events).toContainEqual({ type: 'off', effect: 'clones' });
    expect(events).not.toContainEqual({ type: 'needPlate' });
    expect(last.state.body).toBe('none');
  });

  test('three while sharingan is on switches to rinnegan', () => {
    const m = createMachine();
    run(m, 'two', 0, 500);
    const { events, last } = run(m, 'three', 1600, 2200);
    expect(triggers(events)).toEqual(['rinnegan']);
    expect(events.some((e) => e.type === 'off')).toBe(false);
    expect(last.state.eye).toBe('rinnegan');
  });

  test('both palms held do not cancel', () => {
    const m = createMachine();
    run(m, 'two', 0, 500);
    const { events, last } = run(m, 'openBoth', 1600, 2600);
    expect(triggers(events)).not.toContain('cancel');
    expect(last.state.eye).toBe('sharingan');
  });

  test('hold progress is about half way at 250 ms and 0 during the cooldown', () => {
    const m = createMachine();
    const half = run(m, 'two', 0, 250);
    expect(half.last.hold.sign).toBe('two');
    expect(half.last.hold.progress).toBeCloseTo(0.5, 1);
    run(m, 'two', 283, 500);
    expect(m.step('three', 700, true).hold.progress).toBe(0);
  });
});
