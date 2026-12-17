import * as THREE from 'three';
import { maxRavens } from '../../platform';
import type { BBox } from '../../tracking/segment';
import type { Stage } from '../stage';
import { ravenTimeline } from './ravenTimeline';

type Smoke = { spawn(x: number, y: number, size: number): void };
type Raven = { home: { x: number; y: number }; dir: { x: number; y: number }; size: number; flapOffset: number; speed: number };

/** Two frames (wings up, wings down) of an original raven silhouette, drawn in code. */
export function drawRavenFrames(): THREE.CanvasTexture[] {
  return [true, false].map((up) => {
    const s = 128;
    const c = document.createElement('canvas');
    c.width = s;
    c.height = s;
    const g = c.getContext('2d')!;
    g.translate(s / 2, s / 2);
    const body = g.createLinearGradient(-40, 0, 40, 0);
    body.addColorStop(0, '#0b0b16');
    body.addColorStop(0.6, '#1d1830');
    body.addColorStop(1, '#0b0b16');
    g.fillStyle = body;
    // Body and head (facing right).
    g.beginPath();
    g.ellipse(0, 6, 30, 12, -0.1, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.arc(30, 0, 10, 0, Math.PI * 2);
    g.fill();
    // Beak.
    g.fillStyle = '#2a2a33';
    g.beginPath();
    g.moveTo(38, -3);
    g.lineTo(54, 2);
    g.lineTo(38, 5);
    g.closePath();
    g.fill();
    // Tail fan.
    g.fillStyle = '#0b0b16';
    g.beginPath();
    g.moveTo(-26, 4);
    g.lineTo(-52, -6);
    g.lineTo(-54, 10);
    g.lineTo(-50, 20);
    g.closePath();
    g.fill();
    // Wing: raised or lowered, with feather tips.
    g.fillStyle = '#14122a';
    g.beginPath();
    const wy = up ? -50 : 48;
    g.moveTo(-14, 2);
    g.quadraticCurveTo(-4, wy * 0.6, 6, wy);
    for (let k = 0; k < 4; k++) g.lineTo(10 + k * 6, wy + (up ? 8 : -8) * (k % 2 ? 1 : 0.4));
    g.quadraticCurveTo(16, wy * 0.3, 14, 2);
    g.closePath();
    g.fill();
    // Eye glint.
    g.fillStyle = '#c9b8ff';
    g.beginPath();
    g.arc(33, -3, 2, 0, Math.PI * 2);
    g.fill();
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.NoColorSpace;
    return tex;
  });
}

const easeInOut = (k: number) => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);

/** Raven Scatter: the user bursts into a flock that flies off, circles back and reforms them. */
export function createRavens(stage: Stage, smoke: Smoke) {
  const frames = drawRavenFrames();
  const n = maxRavens();
  const mats = frames.map(
    // DoubleSide: the overlay flips y with a negative scale, which would otherwise cull the sprites.
    (map) => new THREE.SpriteMaterial({ map, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide }),
  );
  const sprites = Array.from({ length: n }, () => {
    const sp = new THREE.Sprite(mats[0]);
    sp.renderOrder = 22;
    sp.visible = false;
    stage.scene.add(sp);
    return sp;
  });
  let ravens: Raven[] = [];
  let start = -1;
  let puffed = false;
  let centre = { x: 0, y: 0 };
  let span = 0;
  const u = stage.composite.uniforms;

  function reset() {
    start = -1;
    for (const sp of sprites) sp.visible = false;
    u.uHide.value = 0;
  }

  return {
    active: () => start >= 0,
    cancel: reset,
    /** bbox: where the user is (from the mask), in video uv. */
    start(bbox: BBox, tMs: number) {
      const a = stage.toScreen({ x: bbox.x, y: bbox.y });
      const b = stage.toScreen({ x: bbox.x + bbox.w, y: bbox.y + bbox.h });
      const minX = Math.min(a.x, b.x);
      const minY = Math.min(a.y, b.y);
      const w = Math.abs(b.x - a.x);
      const h = Math.abs(b.y - a.y);
      centre = { x: minX + w / 2, y: minY + h / 2 };
      const { w: sw, h: sh } = stage.size();
      span = Math.hypot(sw, sh);
      ravens = Array.from({ length: n }, () => {
        const ang = Math.random() * Math.PI * 2;
        return {
          home: { x: minX + Math.random() * w, y: minY + Math.random() * h * 0.8 },
          dir: { x: Math.cos(ang), y: Math.sin(ang) * 0.7 - 0.3 }, // drift upward
          size: sh * (0.03 + Math.random() * 0.03),
          flapOffset: Math.random() * 240,
          speed: 0.6 + Math.random() * 0.5,
        };
      });
      start = tMs;
      puffed = false;
    },
    update(tMs: number) {
      if (start < 0) return;
      const e = tMs - start;
      const { phase, hide } = ravenTimeline(e);
      if (phase === 'done') {
        reset();
        return;
      }
      u.uHide.value = hide;
      if (e >= 3200 && !puffed) {
        puffed = true;
        smoke.spawn(centre.x, centre.y, span * 0.12);
      }
      // How far out each raven is: 0 at home, 1 fully away. Out during the burst, waiting while gone, back on return.
      const out = phase === 'burst' ? easeInOut(e / 1000) : phase === 'gone' ? 1 : 1 - easeInOut(Math.min(1, (e - 2000) / 1300));
      ravens.forEach((r, i) => {
        const sp = sprites[i];
        const dist = out * span * 0.6 * r.speed;
        // While away, circle slightly so the flock doesn't freeze off-screen.
        const swirl = phase === 'gone' ? Math.sin(e / 300 + i) * 0.15 : 0;
        const dx = r.dir.x * Math.cos(swirl) - r.dir.y * Math.sin(swirl);
        const dy = r.dir.x * Math.sin(swirl) + r.dir.y * Math.cos(swirl);
        sp.position.set(r.home.x + dx * dist, r.home.y + dy * dist, 0);
        // Face the direction of travel: outward while leaving, inward on return.
        const goingRight = (phase === 'return' ? -dx : dx) >= 0;
        const shrink = phase === 'return' ? 0.4 + 0.6 * out : 1;
        sp.scale.set((goingRight ? 1 : -1) * r.size * shrink, -r.size * shrink, 1); // y down in the overlay
        sp.material = mats[Math.floor((e + r.flapOffset) / 120) % 2];
        sp.visible = e > 60 && (phase !== 'return' || out > 0.02);
      });
    },
  };
}
