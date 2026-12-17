import * as THREE from 'three';
import type { Stage } from './stage';

/** The "empty room" background image used by invisibility, clones and substitution. */
export function createPlate(stage: Stage) {
  let target: THREE.WebGLRenderTarget | null = null;
  let captured = false;
  let busy = false;

  return {
    has: () => captured,
    busy: () => busy,
    /** Counts down (calling onTick with 3, 2, 1, then null) so the user can step out, then grabs the current frame. */
    async capture(onTick: (n: number | null) => void, countdownSec = 3) {
      if (busy) return;
      busy = true;
      for (let n = countdownSec; n > 0; n--) {
        onTick(n);
        await new Promise((r) => setTimeout(r, 1000));
      }
      onTick(null);
      const { w, h } = stage.videoSize();
      if (!target || target.width !== w || target.height !== h) {
        target?.dispose();
        target = new THREE.WebGLRenderTarget(w, h);
      }
      stage.videoTex.needsUpdate = true; // upload the current frame even if no render has happened since
      stage.copyTexture(stage.videoTex, target);
      captured = true;
      busy = false;
    },
    clear() {
      captured = false;
    },
    texture: (): THREE.Texture | null => (captured && target ? target.texture : null),
  };
}
