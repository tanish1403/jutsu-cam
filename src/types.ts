import type { Action } from './gestures/signModel';

export type { Action };
export type Pt = { x: number; y: number; z?: number }; // normalised 0..1 video coords
export type HandInput = { landmarks: Pt[]; handedness: 'Left' | 'Right' };
export type HandSign = 'none' | 'one' | 'two' | 'three' | 'fist' | 'open' | 'rock' | 'call' | 'thumbUp' | 'ok' | 'other';
export type FrameSign = 'none' | 'one' | 'two' | 'three' | 'twoBoth' | 'fist' | 'open' | 'rock' | 'call' | 'thumbUp' | 'ok';
export type EyeStage = 1 | 2 | 3 | 4;
export type EyeMode = 'none' | EyeStage | 'moon';
export type BodyMode = 'none' | 'invisible' | 'clones' | 'swap' | 'shadowFlame';
export type ModeState = { eye: EyeMode; body: BodyMode };
/** Everything a sign can fire (eyesOff is reported as an `off` event instead). */
export type EffectName = Exclude<Action, 'eyesOff'>;
export type MachineEvent =
  | { type: 'trigger'; effect: EffectName }
  | { type: 'off'; effect: EffectName } // a mode switched off by its own sign (or eyes by palm-over-eyes)
  | { type: 'needPlate' }
  | { type: 'eyeStage'; stage: EyeStage };
export type MachineOutput = {
  state: ModeState;
  events: MachineEvent[];
  hold: { action: Action | null; progress: number }; // progress 0..1 toward holdMs
};
