import { expect, test } from 'vitest';
import { COMBOS, matchCombo } from '../src/gestures/combos';

test('an empty or started sequence is partial', () => {
  expect(matchCombo([])).toEqual({ status: 'partial' });
  expect(matchCombo(['fist'])).toEqual({ status: 'partial' });
});

test('fist two three is Fireball', () => {
  const r = matchCombo(['fist', 'two', 'three']);
  expect(r.status).toBe('match');
  expect(r.status === 'match' && r.combo.name).toBe('Fireball');
});

test('one fist one is Kamui', () => {
  const r = matchCombo(['one', 'fist', 'one']);
  expect(r.status === 'match' && r.combo.effect).toBe('kamui');
});

test('a sequence no combo starts with fails', () => {
  expect(matchCombo(['fist', 'one'])).toEqual({ status: 'fail' });
});

test('the four combos are defined with the agreed steps', () => {
  expect(COMBOS.map((c) => [c.effect, c.steps.join(',')])).toEqual([
    ['fireball', 'fist,two,three'],
    ['crows', 'two,one,fist'],
    ['amaterasu', 'three,two,one'],
    ['kamui', 'one,fist,one'],
  ]);
});
