import type { MachineEvent } from '../types';

export type TutorialStep = {
  text: string;
  /** The event that completes this step; none means the step waits for the Next button. */
  done?: (ev: MachineEvent) => boolean;
};

export const TUTORIAL: TutorialStep[] = [
  {
    text: 'Welcome! Make a sign at the camera with your palm facing it, about an arm’s length away, and hold it until the ring fills.',
  },
  {
    text: 'Show ✌️ two fingers and hold still.',
    done: (ev) => ev.type === 'trigger' && ev.effect === 'eyes',
  },
  {
    text: 'Eyes, stage 1! Lower your hand, then show ✌️ again to power up to stage 2.',
    done: (ev) => ev.type === 'eyeStage' && ev.stage === 2,
  },
  {
    text: 'Cover your eyes with your palm 🙈 to turn them off.',
    done: (ev) => ev.type === 'off' && ev.effect === 'eyes',
  },
  {
    text: 'Now show 🤘 (index and pinky up) for Fire Breath.',
    done: (ev) => ev.type === 'trigger' && ev.effect === 'fireball',
  },
  {
    text: 'Done! Jutsu marked 📷 need a photo of the empty room: press 📷 and step out of view. Open ☰ to see every sign or record your own. ❓ replays this guide.',
  },
];

/** The step to show after `ev`: the next one when `ev` completes step `i`, otherwise the same one. */
export function tutorialNext(i: number, ev: MachineEvent): number {
  return TUTORIAL[i]?.done?.(ev) ? i + 1 : i;
}
