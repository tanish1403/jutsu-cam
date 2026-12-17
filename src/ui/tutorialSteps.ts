import type { MachineEvent } from '../types';

export type TutorialStep = {
  text: string;
  /** The event that completes this step; none means the step waits for the Next button. */
  done?: (ev: MachineEvent) => boolean;
};

export const TUTORIAL: TutorialStep[] = [
  {
    text: 'Welcome! Make hand signs at the camera with your palm facing it, about an arm’s length away. A ring fills while you hold a sign.',
  },
  {
    text: 'Show ✌️ two fingers and hold still until the ring fills.',
    done: (ev) => ev.type === 'trigger' && ev.effect === 'ember',
  },
  {
    text: 'Ember Eyes! Show ✌️ again to switch them off.',
    done: (ev) => ev.type === 'off' && ev.effect === 'ember',
  },
  {
    text: 'Now a seal. Raise both open palms 🙌 and hold.',
    done: (ev) => ev.type === 'sealStart',
  },
  {
    text: 'Make ✊ then ✌️ then 🤟, one at a time, holding each for a moment. You can keep the other palm up. The strip at the top shows the next sign.',
    done: (ev) => ev.type === 'trigger' && ev.effect === 'fireball',
  },
  {
    text: 'Fire Breath! Jutsu marked 📷 need a photo of the empty room: press 📷 Capture room and step out of view. ☰ lists every sign and seal, ❓ replays this guide.',
  },
];

/** The step to show after `ev`: the next one when `ev` completes step `i`, back to the seal start if the seal ran out. */
export function tutorialNext(i: number, ev: MachineEvent): number {
  const step = TUTORIAL[i];
  if (step?.done?.(ev)) return i + 1;
  if (i === 4 && ev.type === 'sealFail') return 3;
  return i;
}
