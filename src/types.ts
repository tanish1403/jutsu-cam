export type Pt = { x: number; y: number; z?: number }; // normalised 0..1 video coords
export type HandInput = { landmarks: Pt[]; handedness: 'Left' | 'Right' };
export type HandSign = 'none' | 'one' | 'two' | 'three' | 'fist' | 'open' | 'other';
export type FrameSign = 'none' | 'one' | 'two' | 'three' | 'twoBoth' | 'fist' | 'open';
export type EyeMode = 'none' | 'sharingan' | 'rinnegan';
export type BodyMode = 'none' | 'invisible' | 'clones';
export type ModeState = { eye: EyeMode; body: BodyMode };
export type EffectName = 'sharingan' | 'rinnegan' | 'invisible' | 'clones' | 'substitution' | 'cancel';
export type MachineEvent = { type: 'trigger'; effect: EffectName } | { type: 'needPlate' };
export type MachineOutput = {
  state: ModeState;
  events: MachineEvent[];
  hold: { sign: FrameSign; progress: number }; // progress 0..1 toward holdMs
};
