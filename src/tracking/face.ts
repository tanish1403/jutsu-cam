import type { Pt } from '../types';
import { createClock } from './clock';
import { modelUrl, withGpuFallback, type Vision } from './vision';

export type EyeGeom = { center: Pt; radius: number; contour: Pt[] };
export type Eyes = { left: EyeGeom; right: EyeGeom };

// Subject's right eye (appears on the viewer's left in a mirrored view) and left eye.
const RIGHT_IRIS = 468;
const LEFT_IRIS = 473;
const RIGHT_CONTOUR = [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246];
const LEFT_CONTOUR = [263, 249, 390, 373, 374, 380, 381, 382, 362, 398, 384, 385, 386, 387, 388, 466];

/**
 * Iris centre/radius and eyelid outline for both eyes.
 * `aspect` is video width ÷ height, so the radius is measured in x-normalised units even though y is scaled differently.
 */
export function eyeGeometry(landmarks: Pt[], aspect = 1): Eyes | null {
  if (landmarks.length < 478) return null;
  const eye = (iris: number, contour: number[]): EyeGeom => {
    const c = landmarks[iris];
    let r = 0;
    for (let i = 1; i <= 4; i++) {
      const p = landmarks[iris + i];
      r += Math.hypot(p.x - c.x, (p.y - c.y) / aspect);
    }
    return { center: { x: c.x, y: c.y }, radius: r / 4, contour: contour.map((i) => ({ x: landmarks[i].x, y: landmarks[i].y })) };
  };
  return { right: eye(RIGHT_IRIS, RIGHT_CONTOUR), left: eye(LEFT_IRIS, LEFT_CONTOUR) };
}

/** Exponential smoothing of a number vector; a null frame resets it so the next value is taken as-is. */
export function createSmoother(alpha: number) {
  let prev: number[] | null = null;
  return {
    next(v: number[] | null): number[] | null {
      if (!v) {
        prev = null;
        return null;
      }
      prev = prev && prev.length === v.length ? v.map((x, i) => prev![i] + (x - prev![i]) * alpha) : [...v];
      return prev;
    },
    reset() {
      prev = null;
    },
  };
}

export async function createFace(v: Vision) {
  const landmarker = await withGpuFallback((delegate) =>
    v.mp.FaceLandmarker.createFromOptions(v.fs, {
      baseOptions: { modelAssetPath: modelUrl('face_landmarker.task'), delegate },
      runningMode: 'VIDEO',
      numFaces: 1,
    }),
  );
  const clock = createClock();
  return {
    detect(video: HTMLVideoElement, tMs: number): Pt[] | null {
      return landmarker.detectForVideo(video, clock.next(tMs)).faceLandmarks[0] ?? null;
    },
  };
}
