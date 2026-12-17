import * as THREE from 'three';
import { FrameRing } from '../frameRing';
import type { Stage } from '../stage';

const RING = 12;
const FADE_MS = 300;
/** Clone layout: horizontal offset (fraction of screen width) and how many frames behind the user it is. */
export const CLONE_SLOTS = [
  { dx: -0.22, delay: 4 },
  { dx: 0.22, delay: 8 },
  { dx: -0.42, delay: 10 },
  { dx: 0.42, delay: 12 },
];

type Frame = { video: THREE.Texture; mask: THREE.Texture };

/**
 * Keeps the last 12 video frames + masks on the GPU and draws delayed, shifted copies of the user
 * through the stage's composite shader.
 */
export function createClones(stage: Stage, liveMask: THREE.Texture) {
  const ring = new FrameRing<Frame>(RING);
  const videoRTs: THREE.WebGLRenderTarget[] = [];
  const maskRTs: THREE.WebGLRenderTarget[] = [];
  let pushes = 0;
  let count: 2 | 4 = 2;
  let on = false;
  let alpha = 0;
  let last = 0;
  const u = stage.composite.uniforms;

  const ensureTargets = (vw: number, vh: number, mw: number, mh: number) => {
    if (videoRTs[0]?.width === vw && videoRTs[0]?.height === vh && maskRTs[0]?.width === mw && maskRTs[0]?.height === mh) return;
    [...videoRTs, ...maskRTs].forEach((t) => t.dispose());
    videoRTs.length = maskRTs.length = 0;
    for (let i = 0; i < RING; i++) {
      videoRTs.push(new THREE.WebGLRenderTarget(vw, vh));
      maskRTs.push(new THREE.WebGLRenderTarget(mw, mh));
    }
    ring.clear();
  };

  return {
    setActive(active: boolean, n: 2 | 4) {
      on = active;
      count = n;
    },
    /** Call once per new video frame, after the live mask texture was updated. */
    push() {
      if (!on) return;
      const img = liveMask.image as { width: number; height: number };
      const { w, h } = stage.videoSize();
      ensureTargets(w, h, img.width, img.height);
      const i = pushes++ % RING;
      stage.copyTexture(stage.videoTex, videoRTs[i]);
      stage.copyTexture(liveMask, maskRTs[i], true);
      ring.push({ video: videoRTs[i].texture, mask: maskRTs[i].texture });
    },
    update(tMs: number) {
      const dt = last ? tMs - last : 0;
      last = tMs;
      alpha = on && ring.size() > 0 ? Math.min(1, alpha + dt / FADE_MS) : Math.max(0, alpha - dt / FADE_MS);
      u.uClonesAlpha.value = alpha;
      if (!on && alpha === 0) ring.clear(); // fully faded out: drop the old frames
      if (ring.size() === 0) {
        u.uCloneCount.value = 0;
        return;
      }
      const off = u.uCloneOff.value as THREE.Vector4;
      for (let k = 0; k < 4; k++) {
        const f = ring.get(CLONE_SLOTS[k].delay)!;
        u[`uC${k}`].value = f.video;
        u[`uCM${k}`].value = f.mask;
        off.setComponent(k, CLONE_SLOTS[k].dx);
      }
      u.uCloneCount.value = count;
    },
    /** Screen positions where clones appear (for smoke puffs). */
    positions(): number[] {
      return CLONE_SLOTS.slice(0, count).map((s) => s.dx);
    },
  };
}
