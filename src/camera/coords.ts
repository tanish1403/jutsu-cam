import type { Pt } from '../types';

type Size = { w: number; h: number };

/** Cover-fit scale and offset of the video on the screen (the video fills the screen and is cropped). */
export function coverFit(video: Size, screen: Size) {
  const scale = Math.max(screen.w / video.w, screen.h / video.h);
  const w = video.w * scale;
  const h = video.h * scale;
  return { w, h, x: (screen.w - w) / 2, y: (screen.h - h) / 2 };
}

/** Converts a normalised video point to screen pixels, matching how the stage draws the video. */
export function normToScreen(p: Pt, video: Size, screen: Size, mirrored: boolean): { x: number; y: number } {
  const f = coverFit(video, screen);
  const nx = mirrored ? 1 - p.x : p.x;
  return { x: nx * f.w + f.x, y: p.y * f.h + f.y };
}
