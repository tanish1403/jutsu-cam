import * as THREE from 'three';

/** A wooden crate (the substitution decoy), drawn in code. Square. */
export function drawCrateTexture(): THREE.CanvasTexture {
  const s = 320;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const g = c.getContext('2d')!;

  // Planks with a little grain and shading.
  const plankH = s / 5;
  for (let i = 0; i < 5; i++) {
    const y = i * plankH;
    const tone = 120 + ((i * 37) % 30);
    const grad = g.createLinearGradient(0, y, 0, y + plankH);
    grad.addColorStop(0, `rgb(${tone + 40} ${tone - 10} ${tone - 60})`);
    grad.addColorStop(1, `rgb(${tone + 10} ${tone - 35} ${tone - 80})`);
    g.fillStyle = grad;
    g.fillRect(0, y, s, plankH);
    g.strokeStyle = 'rgb(60 32 12 / 0.35)';
    g.lineWidth = 1.5;
    for (let k = 0; k < 4; k++) {
      g.beginPath();
      const gy = y + 10 + k * 12;
      g.moveTo(0, gy);
      for (let x = 0; x <= s; x += 20) g.lineTo(x, gy + Math.sin(x * 0.04 + i * 2 + k) * 2.5);
      g.stroke();
    }
    g.fillStyle = 'rgb(40 20 6 / 0.7)';
    g.fillRect(0, y + plankH - 3, s, 3); // gap between planks
  }

  // Frame and diagonal brace.
  const frame = 30;
  g.fillStyle = '#6b3f1c';
  g.fillRect(0, 0, s, frame);
  g.fillRect(0, s - frame, s, frame);
  g.fillRect(0, 0, frame, s);
  g.fillRect(s - frame, 0, frame, s);
  g.save();
  g.translate(s / 2, s / 2);
  g.rotate(-Math.PI / 4);
  g.fillRect(-s * 0.68, -frame / 2, s * 1.36, frame);
  g.restore();
  g.strokeStyle = '#3a1f0a';
  g.lineWidth = 4;
  g.strokeRect(2, 2, s - 4, s - 4);
  g.strokeRect(frame, frame, s - 2 * frame, s - 2 * frame);

  // Nails.
  g.fillStyle = '#c9c2b8';
  for (const [x, y] of [[15, 15], [s - 15, 15], [15, s - 15], [s - 15, s - 15], [s / 2, 15], [s / 2, s - 15]]) {
    g.beginPath();
    g.arc(x, y, 4, 0, Math.PI * 2);
    g.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}
