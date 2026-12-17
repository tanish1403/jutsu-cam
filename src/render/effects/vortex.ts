import type { BBox } from '../../tracking/segment';
import { sfx } from '../../audio/sfx';
import type { Stage } from '../stage';
import { vortexTimeline } from './vortexTimeline';

/** Vortex Step: a swirl pulls the user into a point, holds on the empty room, then returns them. */
export function createVortex(stage: Stage) {
  const u = stage.composite.uniforms;
  let start = -1;
  let returned = false;

  function reset() {
    start = -1;
    u.uVortex.value = 0;
    u.uHide.value = 0;
  }

  return {
    active: () => start >= 0,
    cancel: reset,
    /** bbox: where the user is (from the mask), in video uv. */
    start(bbox: BBox, tMs: number) {
      u.uVortexCenter.value.set(bbox.x + bbox.w / 2, bbox.y + bbox.h / 2);
      u.uVortexRadius.value = 0.6 * Math.max(bbox.w, bbox.h);
      start = tMs;
      returned = false;
      sfx.whoosh();
    },
    update(tMs: number) {
      if (start < 0) return;
      const e = tMs - start;
      const { twist, hide, done } = vortexTimeline(e);
      if (done) {
        reset();
        return;
      }
      if (e >= 1800 && !returned) {
        returned = true;
        sfx.whoosh();
      }
      u.uVortex.value = twist;
      u.uHide.value = hide;
      u.uTime.value = tMs / 1000;
    },
  };
}
