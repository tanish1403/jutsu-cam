import * as THREE from 'three';
import { coverFit } from '../../camera/coords';
import { createSmoother, type Eyes } from '../../tracking/face';
import type { EyeMode } from '../../types';
import type { Stage } from '../stage';
import vert from '../shaders/iris.vert.glsl?raw';
import emberFrag from '../shaders/ember.frag.glsl?raw';
import stormFrag from '../shaders/storm.frag.glsl?raw';
import crimsonFrag from '../shaders/crimson.frag.glsl?raw';
import eclipseFrag from '../shaders/eclipse.frag.glsl?raw';
import moonFrag from '../shaders/moon.frag.glsl?raw';
import veinsFrag from '../shaders/veins.frag.glsl?raw';
import eyeCommon from '../shaders/eyeCommon.glsl?raw';

const CONTOUR_PTS = 16;
const INTRO_MS = 600;

/** Size of the Moon Eyes vein patch relative to the iris diameter. */
const VEINS_SCALE = 2.6;

/**
 * Iris overlays clipped by the eyelid outline (via the stencil buffer), so blinking hides them.
 * Stages 1–4: Ember, Crimson Bloom, Eclipse, Storm. Moon Eyes add faint veins on the skin around each eye.
 */
export function createEyes(stage: Stage) {
  const uniforms = { uTime: { value: 0 }, uIntro: { value: 0 } };
  const mat = (frag: string) =>
    new THREE.ShaderMaterial({
      vertexShader: vert,
      fragmentShader: eyeCommon + frag,
      uniforms,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
      stencilWrite: true,
      stencilRef: 1,
      stencilFunc: THREE.EqualStencilFunc,
      stencilZPass: THREE.KeepStencilOp,
    });
  const materials: Record<Exclude<EyeMode, 'none'>, THREE.ShaderMaterial> = {
    1: mat(emberFrag),
    2: mat(crimsonFrag),
    3: mat(eclipseFrag),
    4: mat(stormFrag),
    moon: mat(moonFrag),
  };
  const veinsMat = new THREE.ShaderMaterial({
    vertexShader: vert,
    fragmentShader: veinsFrag,
    uniforms,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const lidMat = new THREE.MeshBasicMaterial({
    colorWrite: false,
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide,
    stencilWrite: true,
    stencilRef: 1,
    stencilFunc: THREE.AlwaysStencilFunc,
    stencilZPass: THREE.ReplaceStencilOp,
  });

  const makeEye = () => {
    // Triangle fan: vertex 0 = centre, 1..16 = eyelid outline, 17 = first outline point again.
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((CONTOUR_PTS + 2) * 3), 3));
    const idx: number[] = [];
    for (let i = 1; i <= CONTOUR_PTS; i++) idx.push(0, i, i + 1);
    geo.setIndex(idx);
    const lid = new THREE.Mesh(geo, lidMat);
    lid.renderOrder = 10;
    lid.frustumCulled = false;
    const iris = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), materials[1]);
    iris.renderOrder = 11;
    const veins = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), veinsMat);
    veins.renderOrder = 9;
    stage.scene.add(lid, iris, veins);
    return { lid, iris, veins };
  };
  const meshes = [makeEye(), makeEye()];
  const smoother = createSmoother(0.5);
  let currentMode: EyeMode = 'none';
  let introStart = 0;

  const setVisible = (v: boolean) =>
    meshes.forEach((m) => {
      m.lid.visible = m.iris.visible = v;
      m.veins.visible = v && currentMode === 'moon';
    });
  setVisible(false);

  return {
    update(mode: EyeMode, eyes: Eyes | null, tMs: number) {
      if (mode !== currentMode) {
        currentMode = mode;
        introStart = tMs;
        if (mode !== 'none') meshes.forEach((m) => (m.iris.material = materials[mode]));
      }
      if (mode === 'none' || !eyes) {
        smoother.next(null);
        setVisible(false);
        return;
      }
      const flat: number[] = [];
      for (const e of [eyes.right, eyes.left]) {
        flat.push(e.center.x, e.center.y, e.radius);
        for (const p of e.contour) flat.push(p.x, p.y);
      }
      const s = smoother.next(flat)!;
      const fitW = coverFit(stage.videoSize(), stage.size()).w;
      uniforms.uTime.value = tMs / 1000;
      uniforms.uIntro.value = Math.min(1, (tMs - introStart) / INTRO_MS);

      meshes.forEach((m, e) => {
        const o = e * (3 + CONTOUR_PTS * 2);
        const c = stage.toScreen({ x: s[o], y: s[o + 1] });
        const rPx = s[o + 2] * fitW * 1.05;
        m.iris.position.set(c.x, c.y, 0);
        m.iris.scale.set(rPx * 2, rPx * 2, 1);
        m.veins.position.set(c.x, c.y, 0);
        m.veins.scale.set(rPx * 2 * VEINS_SCALE, rPx * 2 * VEINS_SCALE, 1);
        const pos = m.lid.geometry.getAttribute('position') as THREE.BufferAttribute;
        let cx = 0;
        let cy = 0;
        for (let i = 0; i < CONTOUR_PTS; i++) {
          const p = stage.toScreen({ x: s[o + 3 + i * 2], y: s[o + 4 + i * 2] });
          pos.setXYZ(i + 1, p.x, p.y, 0);
          cx += p.x;
          cy += p.y;
        }
        pos.setXYZ(0, cx / CONTOUR_PTS, cy / CONTOUR_PTS, 0);
        pos.setXYZ(CONTOUR_PTS + 1, pos.getX(1), pos.getY(1), 0);
        pos.needsUpdate = true;
      });
      setVisible(true);
    },
  };
}
