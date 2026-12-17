import * as THREE from 'three';
import type { Stage } from '../stage';
import vert from '../shaders/smoke.vert.glsl?raw';
import frag from '../shaders/smoke.frag.glsl?raw';

const MAX = 240;
const PER_BURST = 40;
const LIFE_MS = 700;

type P = { x: number; y: number; vx: number; vy: number; size0: number; size1: number; age: number; alive: boolean };

/** Soft white smoke bursts ("poof"), drawn as point sprites in the overlay layer. */
export function createSmoke(stage: Stage) {
  const ps: P[] = Array.from({ length: MAX }, () => ({ x: 0, y: 0, vx: 0, vy: 0, size0: 0, size1: 0, age: 0, alive: false }));
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(MAX * 3);
  const size = new Float32Array(MAX);
  const alpha = new Float32Array(MAX);
  const seed = Float32Array.from({ length: MAX }, () => Math.random());
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const mat = new THREE.ShaderMaterial({
    vertexShader: vert,
    fragmentShader: frag,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    uniforms: { uPixelRatio: { value: stage.renderer.getPixelRatio() } },
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 30;
  stage.scene.add(points);
  let next = 0;

  return {
    spawn(xPx: number, yPx: number, sizePx: number) {
      for (let i = 0; i < PER_BURST; i++) {
        const p = ps[next];
        next = (next + 1) % MAX;
        const a = Math.random() * Math.PI * 2;
        const speed = (0.25 + Math.random() * 0.9) * sizePx; // px per second
        Object.assign(p, {
          x: xPx + Math.cos(a) * sizePx * 0.1,
          y: yPx + Math.sin(a) * sizePx * 0.1,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed - sizePx * 0.15,
          size0: sizePx * (0.15 + Math.random() * 0.2),
          size1: sizePx * (0.45 + Math.random() * 0.35),
          age: 0,
          alive: true,
        });
      }
    },
    update(dtMs: number) {
      const dt = Math.min(dtMs, 50) / 1000;
      for (let i = 0; i < MAX; i++) {
        const p = ps[i];
        if (p.alive) {
          p.age += dt * 1000;
          if (p.age >= LIFE_MS) p.alive = false;
          p.vx *= 1 - 2.5 * dt;
          p.vy *= 1 - 2.5 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
        }
        const k = p.age / LIFE_MS;
        pos[i * 3] = p.x;
        pos[i * 3 + 1] = p.y;
        size[i] = p.alive ? p.size0 + (p.size1 - p.size0) * Math.sqrt(k) : 0;
        alpha[i] = p.alive ? (k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85) : 0;
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.aSize.needsUpdate = true;
      geo.attributes.aAlpha.needsUpdate = true;
    },
  };
}
