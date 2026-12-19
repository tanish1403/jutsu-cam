import { buildRecording, type Action } from '../gestures/signModel';
import type { HandInput } from '../types';

export type RecorderState = {
  phase: 'idle' | 'countdown' | 'recording' | 'done' | 'failed';
  action?: Action;
  countdown?: number; // 3, 2, 1
  progress?: number; // 0..1 while recording
  frames?: HandInput[][]; // when done
};

/** Records a sign: a 3 s "get ready" countdown, then 3 s of collecting hand frames. */
export function createRecorder(countdownMs = 3000, recordMs = 3000) {
  let action: Action | null = null;
  let start = 0;
  let frames: HandInput[][] = [];

  return {
    active: () => action !== null,
    start(a: Action, tMs: number) {
      action = a;
      start = tMs;
      frames = [];
    },
    cancel() {
      action = null;
      frames = [];
    },
    step(hands: HandInput[], tMs: number): RecorderState {
      if (!action) return { phase: 'idle' };
      const e = tMs - start;
      if (e < countdownMs) return { phase: 'countdown', action, countdown: Math.ceil((countdownMs - e) / 1000) };
      if (e < countdownMs + recordMs) {
        frames.push(hands.map((h) => ({ ...h, landmarks: h.landmarks.map((p) => ({ ...p })) })));
        return { phase: 'recording', action, progress: (e - countdownMs) / recordMs };
      }
      const a = action;
      const got = frames;
      action = null;
      frames = [];
      return buildRecording(got) ? { phase: 'done', action: a, frames: got } : { phase: 'failed', action: a };
    },
  };
}
