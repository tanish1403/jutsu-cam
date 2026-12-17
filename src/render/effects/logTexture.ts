import * as THREE from 'three';

/** An upright wooden log, drawn in code. */
export function drawLogTexture(): THREE.CanvasTexture {
  const w = 160;
  const h = 480;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  const top = 26; // height of the cut top ellipse

  // Bark body with cylindrical shading.
  const bark = g.createLinearGradient(0, 0, w, 0);
  bark.addColorStop(0, '#3b2414');
  bark.addColorStop(0.35, '#7a4a26');
  bark.addColorStop(0.6, '#8b5a2f');
  bark.addColorStop(1, '#2e1b0e');
  g.fillStyle = bark;
  g.beginPath();
  g.moveTo(4, top);
  g.lineTo(4, h - top);
  g.ellipse(w / 2, h - top, w / 2 - 4, top - 4, 0, Math.PI, 0, true);
  g.lineTo(w - 4, top);
  g.closePath();
  g.fill();

  // Bark grooves.
  g.strokeStyle = 'rgb(30 16 6 / 0.55)';
  g.lineWidth = 3;
  for (let i = 0; i < 9; i++) {
    const x = 14 + i * 16 + Math.sin(i * 1.7) * 4;
    g.beginPath();
    g.moveTo(x, top + 10);
    for (let y = top + 10; y < h - top; y += 24) g.lineTo(x + Math.sin(y * 0.05 + i) * 4, y);
    g.stroke();
  }

  // Branch stub.
  g.fillStyle = '#5a361b';
  g.beginPath();
  g.ellipse(w - 10, h * 0.42, 16, 10, -0.4, 0, Math.PI * 2);
  g.fill();

  // Cut top with growth rings.
  g.fillStyle = '#d9b27c';
  g.beginPath();
  g.ellipse(w / 2, top, w / 2 - 4, top - 4, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#a97a45';
  g.lineWidth = 2;
  for (let r = 0.25; r < 1; r += 0.22) {
    g.beginPath();
    g.ellipse(w / 2, top, (w / 2 - 4) * r, (top - 4) * r, 0, 0, Math.PI * 2);
    g.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}
