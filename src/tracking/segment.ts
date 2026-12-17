import type { Vision } from './vision';
import { createClock } from './clock';
import { modelUrl, withGpuFallback } from './vision';

export type Mask = { mask: Float32Array; w: number; h: number };
/** A box in normalised (0..1) video coordinates. */
export type BBox = { x: number; y: number; w: number; h: number };

/** Bounding box (normalised 0..1) of mask values at or above `threshold`, or null if there are none. */
export function maskBBox(mask: Float32Array, w: number, h: number, threshold = 0.5): BBox | null {
  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (mask[y * w + x] >= threshold) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return null;
  return { x: minX / w, y: minY / h, w: (maxX - minX + 1) / w, h: (maxY - minY + 1) / h };
}

/** Person segmentation on a downscaled copy of the video (`width` px wide). */
export async function createSegmenter(v: Vision, width: number) {
  const segmenter = await withGpuFallback((delegate) =>
    v.mp.ImageSegmenter.createFromOptions(v.fs, {
      baseOptions: { modelAssetPath: modelUrl('selfie_segmenter.tflite'), delegate },
      runningMode: 'VIDEO',
      outputConfidenceMasks: true,
      outputCategoryMask: false,
    }),
  );
  const canvas = document.createElement('canvas');
  const clock = createClock();
  const ctx = canvas.getContext('2d', { willReadFrequently: false })!;
  return {
    segment(video: HTMLVideoElement, tMs: number): Mask | null {
      const w = width;
      const h = Math.round((width * video.videoHeight) / video.videoWidth);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      ctx.drawImage(video, 0, 0, w, h);
      const result = segmenter.segmentForVideo(canvas, clock.next(tMs));
      const m = result.confidenceMasks?.[0];
      const out = m ? { mask: m.getAsFloat32Array().slice(), w: m.width, h: m.height } : null;
      result.close();
      return out;
    },
  };
}
