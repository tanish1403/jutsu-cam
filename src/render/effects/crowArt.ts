/**
 * Realistic crow and feather drawings for Raven Scatter, painted in code (no image files).
 * The crow faces right, side-on, in flight.
 */

type Pt = { x: number; y: number };
const add = (a: Pt, b: Pt): Pt => ({ x: a.x + b.x, y: a.y + b.y });
const polar = (len: number, ang: number): Pt => ({ x: Math.cos(ang) * len, y: Math.sin(ang) * len });

/** One long flight feather from `base` toward angle `ang`: a tapered, slightly curved blade. */
function feather(g: CanvasRenderingContext2D, base: Pt, ang: number, len: number, width: number) {
  const n = polar(width / 2, ang + Math.PI / 2);
  const tip = add(base, polar(len, ang));
  const bend = add(add(base, polar(len * 0.6, ang)), polar(width * 0.35, ang + Math.PI / 2));
  g.beginPath();
  g.moveTo(base.x + n.x, base.y + n.y);
  g.quadraticCurveTo(bend.x + n.x * 0.9, bend.y + n.y * 0.9, tip.x, tip.y);
  g.quadraticCurveTo(bend.x - n.x * 0.9, bend.y - n.y * 0.9, base.x - n.x, base.y - n.y);
  g.closePath();
  g.fill();
}

/**
 * A broad crow wing from the shoulder: `lift` 1 = fully raised, -1 = fully lowered.
 * Drawn along +x (length) with the chord along +y, then turned so the trailing edge faces the tail.
 */
function wing(g: CanvasRenderingContext2D, shoulder: Pt, lift: number, shade: string) {
  const ang = -lift * 1.45 - 0.12; // up and slightly back when raised, down when lowered
  const chordSign = Math.sin(ang) < 0 ? -1 : 1;
  const chord = 0.75 + 0.25 * Math.abs(lift); // seen more edge-on mid-stroke
  g.save();
  g.translate(shoulder.x, shoulder.y);
  g.rotate(ang);
  g.scale(1, chordSign * chord);
  g.fillStyle = shade;
  g.beginPath();
  g.moveTo(0, -2);
  g.quadraticCurveTo(24, -9, 48, -7); // leading edge to the wrist
  g.lineTo(112, -1); // outer leading edge
  // Five primaries with gaps between their tips ("fingers").
  const tips = [
    [122, 3],
    [116, 13],
    [108, 21],
    [99, 27],
    [89, 31],
  ];
  tips.forEach(([x, y], k) => {
    g.lineTo(x, y);
    const nx = tips[k + 1] ? (x + tips[k + 1][0]) / 2 - 9 : 80;
    const ny = tips[k + 1] ? (y + tips[k + 1][1]) / 2 - 3 : 33;
    g.lineTo(nx, ny);
  });
  // Scalloped trailing edge of the secondaries back to the body.
  for (let x = 72; x >= 8; x -= 13) g.quadraticCurveTo(x + 2, 46 - (72 - x) * 0.12, x - 6, 38 - (72 - x) * 0.1);
  g.quadraticCurveTo(-2, 30, 0, -2);
  g.closePath();
  g.fill();
  // Feather shafts for texture.
  g.strokeStyle = 'rgba(70,80,110,0.35)';
  g.lineWidth = 1;
  tips.forEach(([x, y]) => {
    g.beginPath();
    g.moveTo(48, 2);
    g.lineTo(x - 4, y - 1);
    g.stroke();
  });
  for (let x = 66; x >= 12; x -= 13) {
    g.beginPath();
    g.moveTo(x * 0.7, 6);
    g.lineTo(x - 3, 36 - (72 - x) * 0.1);
    g.stroke();
  }
  g.restore();
}

/** Draws one crow frame into a 256×256 canvas. */
export function drawCrow(lift: number): HTMLCanvasElement {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const g = c.getContext('2d')!;
  g.translate(s / 2 - 6, s / 2 + 4);
  g.lineJoin = 'round';

  // Far wing, a touch lighter and offset, so the bird reads as 3-D.
  g.save();
  g.translate(-6, -4);
  wing(g, { x: 6, y: -6 }, lift * 0.85, '#191c26');
  g.restore();

  // Tail: a slightly rounded wedge of feathers.
  g.fillStyle = '#0c0d12';
  for (let k = -2; k <= 2; k++) feather(g, { x: -36, y: 4 }, Math.PI + k * 0.11, 62 - Math.abs(k) * 4, 15);

  // Body and head.
  const body = g.createLinearGradient(0, -24, 0, 22);
  body.addColorStop(0, '#1d2230');
  body.addColorStop(0.45, '#0d0e14');
  body.addColorStop(1, '#07070a');
  g.fillStyle = body;
  g.beginPath();
  g.ellipse(0, 2, 52, 21, -0.08, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.ellipse(50, -8, 19, 16, -0.2, 0, Math.PI * 2);
  g.fill();
  // Throat feathers.
  g.beginPath();
  g.moveTo(40, 2);
  g.quadraticCurveTo(52, 12, 62, 2);
  g.lineTo(52, -2);
  g.closePath();
  g.fill();

  // Heavy beak with a curved ridge.
  const beak = g.createLinearGradient(62, -16, 62, 4);
  beak.addColorStop(0, '#2a2d36');
  beak.addColorStop(1, '#0a0a0d');
  g.fillStyle = beak;
  g.beginPath();
  g.moveTo(62, -15);
  g.quadraticCurveTo(82, -15, 96, -5);
  g.quadraticCurveTo(82, -1, 64, 1);
  g.closePath();
  g.fill();
  g.strokeStyle = 'rgba(0,0,0,0.8)';
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(64, -6);
  g.lineTo(92, -5);
  g.stroke();

  // Eye: dark with a small glint.
  g.fillStyle = '#050506';
  g.beginPath();
  g.arc(55, -12, 3.4, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.85)';
  g.beginPath();
  g.arc(56.2, -13.2, 1.1, 0, Math.PI * 2);
  g.fill();

  // Legs tucked under.
  g.strokeStyle = '#0a0a0d';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(-6, 18);
  g.lineTo(-20, 26);
  g.stroke();

  // Near wing over the body.
  wing(g, { x: 8, y: -8 }, lift, '#0b0c11');

  // Blue-violet sheen on the top surfaces, like real crow plumage.
  g.globalCompositeOperation = 'source-atop';
  const sheen = g.createLinearGradient(0, -90, 0, 60);
  sheen.addColorStop(0, 'rgba(70,90,150,0.35)');
  sheen.addColorStop(0.5, 'rgba(40,40,80,0.12)');
  sheen.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = sheen;
  g.fillRect(-140, -140, 280, 280);
  g.globalCompositeOperation = 'source-over';
  return c;
}

/** A loose black feather (for the burst), 64×64, pointing up. */
export function drawFeather(): HTMLCanvasElement {
  const s = 64;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const g = c.getContext('2d')!;
  g.translate(s / 2, s / 2);
  const vane = g.createLinearGradient(-10, 0, 10, 0);
  vane.addColorStop(0, '#0b0c12');
  vane.addColorStop(0.5, '#222736');
  vane.addColorStop(1, '#0b0c12');
  g.fillStyle = vane;
  g.beginPath();
  g.moveTo(0, -28);
  g.quadraticCurveTo(11, -10, 7, 14);
  g.lineTo(0, 20);
  g.lineTo(-6, 12);
  g.quadraticCurveTo(-10, -8, 0, -28);
  g.fill();
  // Ragged barbs.
  g.strokeStyle = 'rgba(0,0,0,0.6)';
  g.lineWidth = 1;
  for (let y = -20; y < 14; y += 5) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(8, y + 4);
    g.moveTo(0, y + 2);
    g.lineTo(-6, y + 6);
    g.stroke();
  }
  g.strokeStyle = '#3a3f4e';
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(0, -26);
  g.lineTo(0, 28);
  g.stroke();
  return c;
}
