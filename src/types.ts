export type Pt = { x: number; y: number; z?: number }; // normalised 0..1 video coords
export type HandInput = { landmarks: Pt[]; handedness: 'Left' | 'Right' };
export type HandSign = 'none' | 'one' | 'two' | 'three' | 'fist' | 'open' | 'rock' | 'call' | 'thumbUp' | 'ok' | 'other';
export type FrameSign = 'none' | 'one' | 'two' | 'three' | 'twoBoth' | 'fist' | 'open' | 'rock' | 'call' | 'thumbUp' | 'ok';
export type EyeMode = 'none' | 'ember' | 'storm';
export type BodyMode = 'none' | 'invisible' | 'clones' | 'shadowFlame';
export type ModeState = { eye: EyeMode; body: BodyMode };
export type EffectName =
  | 'ember'
  | 'storm'
  | 'invisible'
  | 'clones'
  | 'substitution'
  | 'cancel'
  | 'fireball'
  | 'ravens'
  | 'shadowFlame'
  | 'vortex';
export type MachineEvent =
  | { type: 'trigger'; effect: EffectName }
  | { type: 'off'; effect: EffectName } // a toggle was switched off by its own sign
  | { type: 'needPlate' }
  | { type: 'sealStart' }
  | { type: 'sealStep'; steps: FrameSign[] }
  | { type: 'sealMiss'; sign: FrameSign } // a step that fits no combo; ignored
  | { type: 'sealFail' };
export type SealState = { active: boolean; steps: FrameSign[]; remainingMs: number };
export type MachineOutput = {
  state: ModeState;
  events: MachineEvent[];
  hold: { sign: FrameSign; progress: number }; // progress 0..1 toward holdMs
  seal: SealState;
};
