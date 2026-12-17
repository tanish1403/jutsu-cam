import * as THREE from 'three';
import { maxFireParticles } from '../../platform';
import type { Stage } from '../stage';
import vert from '../shaders/fire.vert.glsl?raw';
import frag from '../shaders/fire.frag.glsl?raw';
import { clampFireSize, fireballPhase } from './fireballPhase';

const LIFE_MS = 900;

type P = { x: number; y: number; vx: number; vy: number; size0: number; size1: number; age: number; alive: boolean };

/**
 * Fire Breath: a stream of additive fire particles from the mouth, spreading toward the camera.
 * Particles fly outward (and a little up) and grow, as if the flame is coming at the viewer.
 */
export function createFireball(stage: Stage) {
  const max = maxFireParticles();
  const ps: P[] = Array.from({ length: max }, () => ({ x: 0, y: 0, vx: 0, vy: 0, size0: 0, size1: 0, age: 0, alive: false }));
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(max * 3);
  const size = new Float32Array(max);
  const life = new Float32Array(max).fill(1);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('aLife', new THREE.BufferAttribute(life, 1));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(Float32Array.from({ length: max }, () => Math.random()), 1));
  const mat = new THREE.ShaderMaterial({
    vertexShader: vert,
    fragmentShader: frag,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uPixelRatio: { value: stage.renderer.getPixelRatio() } },
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 25;
  points.visible = false;
  stage.scene.add(points);

  const gl = stage.renderer.getContext();
  const maxPoint = (gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE) as Float32Array)[1] / stage.renderer.getPixelRatio();
  let start = -1;
  let next = 0;
  let carry = 0; // fractional particles owed to the next frame
  let alive = 0;

  function emit(x: number, y: number, facePx: number) {
    const p = ps[next];
    next = (next + 1) % max;
    // A cone opening toward the viewer: wide sideways spread, slight downward throw, then rising heat.
    const side = (Math.random() - 0.5) * 2;
    const speed = facePx * (3.5 + Math.random() * 3.0); // px per second
    Object.assign(p, {
      x: x + side * facePx * 0.08,
      y,
      vx: side * speed,
      vy: speed * (0.15 + Math.random() * 0.35),
      size0: facePx * (0.2 + Math.random() * 0.15),
      size1: facePx * (2.2 + Math.random() * 2.0),
      age: 0,
      alive: true,
    });
  }

  return {
    active: () => start >= 0,
    start(tMs: number) {
      start = tMs;
      carry = 0;
      points.visible = true;
    },
    cancel() {
      start = -1;
      for (const p of ps) p.alive = false;
      points.visible = false;
    },
    /** mouthPx: mouth in screen pixels (null while the face is lost); facePx: distance between the outer eye corners. */
    update(tMs: number, dtMs: number, mouthPx: { x: number; y: number } | null, facePx: number) {
      if (start < 0) return;
      const { emitting, done } = fireballPhase(tMs - start);
      const dt = Math.min(dtMs, 50) / 1000;
      if (emitting && mouthPx && facePx > 0) {
        carry += (max / (LIFE_MS / 1000)) * 0.9 * dt; // keeps the pool ~90% busy
        while (carry >= 1) {
          emit(mouthPx.x, mouthPx.y, facePx);
          carry -= 1;
        }
      }
      alive = 0;
      for (let i = 0; i < max; i++) {
        const p = ps[i];
        if (p.alive) {
          p.age += dt * 1000;
          if (p.age >= LIFE_MS) p.alive = false;
          else alive++;
          p.vy -= facePx * 2.2 * dt; // heat rises
          p.vx *= 1 - 0.8 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
        }
        const k = Math.min(1, p.age / LIFE_MS);
        pos[i * 3] = p.x;
        pos[i * 3 + 1] = p.y;
        size[i] = p.alive ? clampFireSize(p.size0 + (p.size1 - p.size0) * Math.sqrt(k), stage.size().h, maxPoint) : 0;
        life[i] = p.alive ? k : 1;
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.aSize.needsUpdate = true;
      geo.attributes.aLife.needsUpdate = true;
      if (done && alive === 0) {
        start = -1;
        points.visible = false;
      }
    },
  };
}
