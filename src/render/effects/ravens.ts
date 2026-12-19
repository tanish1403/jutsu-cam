import * as THREE from 'three';
import { maxRavens } from '../../platform';
import type { BBox } from '../../tracking/segment';
import type { Stage } from '../stage';
import { drawCrow, drawFeather } from './crowArt';
import { ravenTimeline } from './ravenTimeline';

type Smoke = { spawn(x: number, y: number, size: number): void };
type Crow = {
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  home: { x: number; y: number };
  dir: { x: number; y: number };
  size: number;
  delay: number; // ms after the start before this crow bursts out
  flap: number; // phase offset
  speed: number;
};
type Feather = {
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  spin: number;
  size: number;
  born: number;
  life: number;
};

/** Wing positions for one flap cycle (raised → lowered → raised). */
const FLAP_LIFTS = [1, 0.35, -0.35, -1, -0.35, 0.35];
const FLAP_FRAME_MS = 55;
const FEATHER_LIFE_MS = 1800;

const easeInOut = (k: number) => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);

/** Raven Scatter: the user bursts into a flock of crows and loose feathers; the crows circle back and reform them. */
export function createRavens(stage: Stage, smoke: Smoke) {
  const frames = FLAP_LIFTS.map((l) => {
    const t = new THREE.CanvasTexture(drawCrow(l));
    t.colorSpace = THREE.NoColorSpace;
    return t;
  });
  const featherTex = new THREE.CanvasTexture(drawFeather());
  featherTex.colorSpace = THREE.NoColorSpace;
  const plane = new THREE.PlaneGeometry(1, 1);
  // DoubleSide: the overlay flips y with a negative scale, which would otherwise cull the meshes.
  const material = (map: THREE.Texture) =>
    new THREE.MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide });

  const n = maxRavens();
  const crowMeshes = Array.from({ length: n }, () => {
    const m = new THREE.Mesh(plane, material(frames[0]));
    m.renderOrder = 22;
    m.visible = false;
    stage.scene.add(m);
    return m;
  });
  const featherMeshes = Array.from({ length: n * 2 }, () => {
    const m = new THREE.Mesh(plane, material(featherTex));
    m.renderOrder = 21;
    m.visible = false;
    stage.scene.add(m);
    return m;
  });

  let crows: Crow[] = [];
  let feathers: Feather[] = [];
  let start = -1;
  let lastT = 0;
  let puffed = false;
  let returnBurst = false;
  let centre = { x: 0, y: 0 };
  let box = { x: 0, y: 0, w: 0, h: 0 };
  let span = 0;
  const u = stage.composite.uniforms;

  function reset() {
    start = -1;
    crowMeshes.forEach((m) => (m.visible = false));
    featherMeshes.forEach((m) => (m.visible = false));
    feathers = [];
    u.uHide.value = 0;
  }

  /** Releases `count` loose feathers from random spots on the user's outline box. */
  function shedFeathers(count: number, tMs: number) {
    const { h: sh } = stage.size();
    for (let i = 0; i < count; i++) {
      const mesh = featherMeshes.find((m) => !feathers.some((f) => f.mesh === m));
      if (!mesh) return;
      const ang = Math.random() * Math.PI * 2;
      const v = sh * (0.15 + Math.random() * 0.35); // px per second
      feathers.push({
        mesh,
        x: box.x + Math.random() * box.w,
        y: box.y + Math.random() * box.h * 0.85,
        vx: Math.cos(ang) * v,
        vy: Math.sin(ang) * v * 0.6 - sh * 0.12,
        rot: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 6,
        size: sh * (0.035 + Math.random() * 0.035),
        born: tMs,
        life: FEATHER_LIFE_MS * (0.7 + Math.random() * 0.5),
      });
    }
  }

  function updateFeathers(tMs: number, dt: number) {
    const { h: sh } = stage.size();
    feathers = feathers.filter((f) => {
      const age = tMs - f.born;
      if (age > f.life) {
        f.mesh.visible = false;
        return false;
      }
      // Drag, a gentle fall, and a side-to-side sway like a real feather.
      f.vx *= Math.pow(0.35, dt);
      f.vy = f.vy * Math.pow(0.35, dt) + sh * 0.25 * dt;
      f.x += (f.vx + Math.sin(age / 180 + f.rot) * sh * 0.05) * dt;
      f.y += f.vy * dt;
      f.rot += f.spin * dt;
      f.mesh.position.set(f.x, f.y, 0);
      f.mesh.rotation.z = f.rot + Math.sin(age / 220) * 0.6;
      f.mesh.scale.set(f.size * 0.5, -f.size, 1);
      f.mesh.material.opacity = Math.min(1, (f.life - age) / 400);
      f.mesh.visible = true;
      return true;
    });
  }

  return {
    active: () => start >= 0,
    cancel: reset,
    /** bbox: where the user is (from the mask), in video uv. */
    start(bbox: BBox, tMs: number) {
      const a = stage.toScreen({ x: bbox.x, y: bbox.y });
      const b = stage.toScreen({ x: bbox.x + bbox.w, y: bbox.y + bbox.h });
      box = { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(b.x - a.x), h: Math.abs(b.y - a.y) };
      centre = { x: box.x + box.w / 2, y: box.y + box.h / 2 };
      const { w: sw, h: sh } = stage.size();
      span = Math.hypot(sw, sh);
      crows = crowMeshes.map((mesh) => {
        const ang = Math.random() * Math.PI * 2;
        return {
          mesh,
          home: { x: box.x + Math.random() * box.w, y: box.y + Math.random() * box.h * 0.8 },
          dir: { x: Math.cos(ang), y: Math.sin(ang) * 0.6 - 0.35 }, // mostly outward and up
          size: sh * (0.07 + Math.random() * 0.06),
          delay: Math.random() * 450,
          flap: Math.random() * FLAP_FRAME_MS * FLAP_LIFTS.length,
          speed: 0.6 + Math.random() * 0.5,
        };
      });
      feathers = [];
      featherMeshes.forEach((m) => (m.visible = false));
      start = tMs;
      lastT = tMs;
      puffed = false;
      returnBurst = false;
      shedFeathers(n, tMs);
    },
    update(tMs: number) {
      if (start < 0) return;
      const dt = Math.min(0.05, Math.max(0, (tMs - lastT) / 1000));
      lastT = tMs;
      const e = tMs - start;
      const { phase, hide } = ravenTimeline(e);
      if (phase === 'done') {
        reset();
        return;
      }
      u.uHide.value = hide;
      if (e >= 2900 && !returnBurst) {
        returnBurst = true;
        shedFeathers(Math.round(n * 0.6), tMs);
      }
      if (e >= 3200 && !puffed) {
        puffed = true;
        smoke.spawn(centre.x, centre.y, span * 0.1);
      }
      crows.forEach((c, i) => {
        const local = Math.max(0, e - c.delay);
        // How far out each crow is: 0 at home, 1 fully away.
        const out =
          phase === 'burst'
            ? easeInOut(Math.min(1, local / (1000 - c.delay)))
            : phase === 'gone'
              ? 1
              : 1 - easeInOut(Math.min(1, (e - 2000) / 1300));
        const dist = out * span * 0.6 * c.speed;
        const swirl = phase === 'gone' ? Math.sin(e / 300 + i) * 0.15 : 0;
        const dx = c.dir.x * Math.cos(swirl) - c.dir.y * Math.sin(swirl);
        const dy = c.dir.x * Math.sin(swirl) + c.dir.y * Math.cos(swirl);
        const bob = Math.sin((e + c.flap) / 90) * c.size * 0.06;
        c.mesh.position.set(c.home.x + dx * dist, c.home.y + dy * dist + bob, 0);
        // Face and tilt toward the direction of travel: outward while leaving, inward on return.
        const vx = phase === 'return' ? -dx : dx;
        const vy = phase === 'return' ? -dy : dy;
        const right = vx >= 0;
        c.mesh.rotation.z = Math.atan2(vy, Math.abs(vx)) * 0.5 * (right ? 1 : -1);
        // Crows grow out of the body as they burst, and shrink back into it on return.
        const grow = phase === 'burst' ? Math.min(1, local / 250) : phase === 'return' ? 0.35 + 0.65 * out : 1;
        c.mesh.scale.set((right ? 1 : -1) * c.size * grow, -c.size * grow, 1); // y down in the overlay
        c.mesh.material.map = frames[Math.floor((e + c.flap) / FLAP_FRAME_MS) % frames.length];
        c.mesh.visible = e > c.delay && (phase !== 'return' || out > 0.02);
      });
      updateFeathers(tMs, dt);
    },
  };
}
