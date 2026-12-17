import type { FrameSign, HandInput, Pt } from '../types';

const LABELS: Record<FrameSign, string> = {
  none: '',
  one: '☝️ One',
  two: '✌️ Two',
  three: '🤟 Three',
  twoBoth: '✌️✌️ Both',
  fist: '✊ Fist',
  open: '🖐 Open',
  openBoth: '🙌 Seal',
};

const HAND_LINKS = [
  [0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [0, 17], [17, 18], [18, 19], [19, 20],
];

export type Hud = ReturnType<typeof createHud>;

export function createHud(root: HTMLElement) {
  root.innerHTML = `
    <div class="badge" hidden>
      <svg viewBox="0 0 40 40"><circle class="track" cx="20" cy="20" r="17"/><circle class="ring" cx="20" cy="20" r="17"/></svg>
      <span class="label"></span>
    </div>
    <div class="fps" hidden></div>
    <div class="toast" hidden></div>
    <div class="countdown" hidden></div>
    <div class="panel" hidden><p class="msg"></p><button class="retry">Retry</button></div>
    <nav class="toolbar">
      <button data-act="capture" title="Capture the empty room (needed for invisibility, clones and substitution)">📷 Capture room</button>
      <button data-act="switch" title="Switch camera">🔄</button>
      <button data-act="sound" title="Sound on/off" aria-pressed="true">🔊</button>
      <button data-act="debug" title="Show tracking points" aria-pressed="false">🐞</button>
    </nav>
    <canvas class="debug" hidden></canvas>`;

  const q = <T extends Element>(s: string) => root.querySelector(s) as T;
  const badge = q<HTMLElement>('.badge');
  const label = q<HTMLElement>('.label');
  const ring = q<SVGCircleElement>('.ring');
  const toast = q<HTMLElement>('.toast');
  const countdown = q<HTMLElement>('.countdown');
  const panel = q<HTMLElement>('.panel');
  const fps = q<HTMLElement>('.fps');
  const debugCanvas = q<HTMLCanvasElement>('canvas.debug');
  const CIRC = 2 * Math.PI * 17;
  ring.style.strokeDasharray = `${CIRC}`;

  const handlers: Record<string, (() => void)[]> = {};
  const on = (act: string, fn: () => void) => (handlers[act] ??= []).push(fn);
  root.querySelectorAll<HTMLButtonElement>('.toolbar button').forEach((b) =>
    b.addEventListener('click', () => handlers[b.dataset.act!]?.forEach((fn) => fn())),
  );
  const toggle = (act: string, onLabel: string, offLabel: string, cb: (on: boolean) => void) => {
    const b = q<HTMLButtonElement>(`[data-act="${act}"]`);
    on(act, () => {
      const v = b.getAttribute('aria-pressed') !== 'true';
      b.setAttribute('aria-pressed', String(v));
      if (onLabel) b.textContent = v ? onLabel : offLabel;
      cb(v);
    });
  };

  let toastTimer = 0;
  let retryFn: (() => void) | null = null;
  q<HTMLButtonElement>('.retry').addEventListener('click', () => {
    panel.hidden = true;
    retryFn?.();
  });

  return {
    setSign(sign: FrameSign, progress: number) {
      badge.hidden = sign === 'none';
      label.textContent = LABELS[sign];
      ring.style.strokeDashoffset = `${CIRC * (1 - progress)}`;
    },
    showToast(msg: string, ms = 2500) {
      toast.textContent = msg;
      toast.hidden = false;
      clearTimeout(toastTimer);
      if (ms > 0) toastTimer = window.setTimeout(() => (toast.hidden = true), ms);
    },
    hideToast() {
      toast.hidden = true;
    },
    showError(msg: string, onRetry: () => void) {
      q<HTMLElement>('.msg').textContent = msg;
      retryFn = onRetry;
      panel.hidden = false;
    },
    showPlatePrompt() {
      this.showToast('First capture the empty room: press 📷 Capture room, then step out of view.', 4000);
      q<HTMLElement>('[data-act="capture"]').classList.add('pulse');
    },
    showCountdown(n: number | null) {
      countdown.hidden = n === null;
      countdown.textContent = n === null ? '' : String(n);
      if (n !== null) q<HTMLElement>('[data-act="capture"]').classList.remove('pulse');
    },
    setFps(n: number | null) {
      fps.hidden = n === null;
      fps.textContent = n === null ? '' : `${Math.round(n)} fps`;
    },
    onCaptureRoom: (cb: () => void) => on('capture', cb),
    onSwitchCamera: (cb: () => void) => on('switch', cb),
    onToggleSound: (cb: (on: boolean) => void) => toggle('sound', '🔊', '🔇', cb),
    onToggleDebug: (cb: (on: boolean) => void) =>
      toggle('debug', '', '', (v) => {
        debugCanvas.hidden = !v;
        cb(v);
      }),
    drawDebug(hands: HandInput[], toScreen: (p: Pt) => { x: number; y: number }, extra: Pt[] = []) {
      if (debugCanvas.hidden) return;
      const w = window.innerWidth;
      const h = window.innerHeight;
      if (debugCanvas.width !== w || debugCanvas.height !== h) {
        debugCanvas.width = w;
        debugCanvas.height = h;
      }
      const g = debugCanvas.getContext('2d')!;
      g.clearRect(0, 0, w, h);
      g.lineWidth = 2;
      for (const hand of hands) {
        const pts = hand.landmarks.map(toScreen);
        g.strokeStyle = '#ffb347';
        g.beginPath();
        for (const [a, b] of HAND_LINKS) {
          g.moveTo(pts[a].x, pts[a].y);
          g.lineTo(pts[b].x, pts[b].y);
        }
        g.stroke();
        g.fillStyle = '#fff';
        for (const p of pts) g.fillRect(p.x - 2, p.y - 2, 4, 4);
      }
      g.fillStyle = '#7df9ff';
      for (const p of extra.map(toScreen)) g.fillRect(p.x - 1, p.y - 1, 2, 2);
    },
  };
}
