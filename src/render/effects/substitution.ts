import * as THREE from 'three';
import { sfx } from '../../audio/sfx';
import type { Stage } from '../stage';
import { drawCrateTexture } from './crateTexture';
import type { createSmoke } from './smoke';
import { substitutionPhase } from './substitutionPhase';

type BBox = { x: number; y: number; w: number; h: number }; // normalised video coords

/** Substitution: poof, a wooden crate where the user stood, then the user slides back in from the side. */
export function createSubstitution(stage: Stage, smoke: ReturnType<typeof createSmoke>) {
  const mat = new THREE.MeshBasicMaterial({
    map: drawCrateTexture(),
    transparent: true,
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const decoy = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
  decoy.renderOrder = 20;
  decoy.visible = false;
  stage.scene.add(decoy);
  const u = stage.composite.uniforms;

  let start = -1;
  let side: -1 | 1 = 1;
  let whooshed = false;
  let centre = { x: 0, y: 0 };
  let sizePx = 0;

  const reset = () => {
    start = -1;
    decoy.visible = false;
    u.uSubHide.value = 0;
    u.uSubShow.value = 0;
    u.uSubShift.value = 0;
  };

  return {
    active: () => start >= 0,
    /** Stops a running substitution at once (e.g. when the camera changes). */
    cancel: reset,
    /** bbox: where the user is (from the mask); s: +1 to reappear to the right of where they stood, -1 to the left. */
    start(bbox: BBox, s: -1 | 1, tMs: number) {
      const a = stage.toScreen({ x: bbox.x, y: bbox.y });
      const b = stage.toScreen({ x: bbox.x + bbox.w, y: bbox.y + bbox.h });
      const w = Math.abs(b.x - a.x);
      const h = Math.abs(b.y - a.y);
      centre = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      sizePx = Math.max(w, h);
      const crateH = h * 0.45;
      decoy.scale.set(crateH, -crateH, 1); // negative: the overlay layer's y axis points down
      decoy.position.set(centre.x, centre.y + h * 0.25, 0); // resting on the floor
      side = s;
      start = tMs;
      whooshed = false;
      smoke.spawn(centre.x, centre.y, sizePx * 0.8);
      sfx.poof();
    },
    update(tMs: number) {
      if (start < 0) return;
      const elapsed = tMs - start;
      const { phase, offsetX } = substitutionPhase(elapsed);
      if (phase === 'done') {
        reset();
        return;
      }
      if (phase === 'return' && !whooshed) {
        whooshed = true;
        sfx.whoosh();
        smoke.spawn(centre.x + side * 0.25 * stage.size().w, centre.y, sizePx * 0.5);
      }
      decoy.visible = true;
      mat.opacity = phase === 'decoy' ? 1 : Math.max(0, 1 - (elapsed - 1000) / 300);
      u.uSubHide.value = 1;
      u.uSubShow.value = phase === 'return' ? 1 : 0;
      u.uSubShift.value = offsetX * side;
    },
  };
}
