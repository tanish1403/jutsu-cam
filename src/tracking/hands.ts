import type { HandLandmarkerResult } from '@mediapipe/tasks-vision';
import type { HandInput } from '../types';
import { createClock } from './clock';
import { modelUrl, withGpuFallback, type Vision } from './vision';

export function toHandInputs(result: HandLandmarkerResult): HandInput[] {
  return result.landmarks.map((landmarks, i) => ({
    landmarks,
    handedness: result.handedness[i]?.[0]?.categoryName === 'Left' ? 'Left' : 'Right',
  }));
}

export async function createHands(v: Vision) {
  const landmarker = await withGpuFallback((delegate) =>
    v.mp.HandLandmarker.createFromOptions(v.fs, {
      baseOptions: { modelAssetPath: modelUrl('hand_landmarker.task'), delegate },
      runningMode: 'VIDEO',
      numHands: 2,
    }),
  );
  const clock = createClock();
  return {
    detect(video: HTMLVideoElement, tMs: number): HandInput[] {
      return toHandInputs(landmarker.detectForVideo(video, clock.next(tMs)));
    },
  };
}
