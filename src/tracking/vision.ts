import type { WasmFileset } from '@mediapipe/tasks-vision';

export type Vision = { mp: typeof import('@mediapipe/tasks-vision'); fs: WasmFileset };

/** Loads MediaPipe from the bundled WASM files (no network). */
export async function loadVision(): Promise<Vision> {
  const mp = await import('@mediapipe/tasks-vision');
  const fs = await mp.FilesetResolver.forVisionTasks(new URL('./wasm', document.baseURI).href);
  return { mp, fs };
}

export const modelUrl = (file: string) => new URL(`./models/${file}`, document.baseURI).href;

/** Tries the GPU first and falls back to the CPU if the device can't do it. */
export async function withGpuFallback<T>(make: (delegate: 'GPU' | 'CPU') => Promise<T>): Promise<T> {
  try {
    return await make('GPU');
  } catch (e) {
    console.warn('GPU delegate failed, falling back to CPU', e);
    return make('CPU');
  }
}
