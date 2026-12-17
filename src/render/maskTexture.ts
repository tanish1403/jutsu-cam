import * as THREE from 'three';
import type { Mask } from '../tracking/segment';

/** Uploads a segmentation mask as an 8-bit single-channel texture (row 0 = top of the image). */
export function createMaskTexture() {
  let data = new Uint8Array(1);
  const texture = new THREE.DataTexture(data, 1, 1, THREE.RedFormat, THREE.UnsignedByteType);
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return {
    texture,
    update(m: Mask) {
      if (data.length !== m.mask.length) {
        data = new Uint8Array(m.mask.length);
        texture.image = { data, width: m.w, height: m.h };
        texture.dispose(); // size changed: reallocate on the GPU
      }
      for (let i = 0; i < m.mask.length; i++) data[i] = m.mask[i] * 255;
      texture.needsUpdate = true;
    },
  };
}
