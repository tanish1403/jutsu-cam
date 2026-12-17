import { COMBOS, nextSteps } from '../gestures/combos';
import { DEFAULT_CONFIG } from '../gestures/machine';
import { isAndroid } from '../platform';
import type { FrameSign, HandInput, Pt, SealState } from '../types';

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

const EMOJI: Partial<Record<FrameSign, string>> = { one: '☝️', two: '✌️', three: '🤟', fist: '✊' };

const SINGLE_SIGNS: [string, string][] = [
  ['✌️', 'Ember Eyes (again: off)'],
  ['🤟', 'Storm Eyes (again: off)'],
  ['☝️', 'Invisibility (again: off) 📷'],
  ['✌️✌️', 'Echo Clones (again: off) 📷'],
  ['✊ → 🖐', 'Swap with a crate 📷'],
  ['🖐', 'Cancel everything'],
  ['🙌', 'Start a seal (6 s)'],
];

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
    <div class="seal" hidden><span class="seal-steps"></span><div class="seal-next"></div><div class="seal-bar"><i></i></div></div>
    <div class="tutorial" hidden><p class="tut-text"></p><div class="tut-row"><span class="tut-count"></span><button class="tut-skip">Skip</button><button class="tut-next">Next</button></div></div>
    <aside class="list" hidden>
      <h2>Signs</h2>
      <ul>${SINGLE_SIGNS.map(([s, n]) => `<li><b>${s}</b> ${n}</li>`).join('')}</ul>
      <h2>Seals <small>🙌 first, then one hand</small></h2>
      <ul class="combos">${COMBOS.map(
        (c) =>
          `<li data-effect="${c.effect}"><b>${c.steps
            .map((s, i) => `<span data-i="${i}">${EMOJI[s]}</span>`)
            .join(' → ')}</b> ${c.name}${c.needsPlate ? ' 📷' : ''}</li>`,
      ).join('')}</ul>
      <p class="note">📷 needs Capture room first.</p>
    </aside>
    <div class="meeting-hint" hidden>${isAndroid() ? 'Meeting mode: double-tap to exit' : 'Meeting mode: press M or Esc (or double-click) to exit'}</div>
    <div class="countdown" hidden></div>
    <div class="panel" hidden><p class="msg"></p><button class="retry">Retry</button></div>
    <nav class="toolbar">
      <button data-act="capture" aria-label="Capture room" title="Capture the empty room (needed for invisibility, clones and substitution)">📷<span class="lbl"> Capture room</span></button>
      <button data-act="switch" title="Switch camera">🔄</button>
      <button data-act="sound" title="Sound on/off" aria-pressed="true">🔊</button>
      <button data-act="list" title="Jutsu list" aria-pressed="false">☰</button>
      <button data-act="meeting" title="Meeting mode: hide buttons for video calls (M)">🎥</button>
      <button data-act="help" title="How to play">❓</button>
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

  const seal = q<HTMLElement>('.seal');
  const sealSteps = q<HTMLElement>('.seal-steps');
  const sealBar = q<HTMLElement>('.seal-bar i');
  const list = q<HTMLElement>('.list');
  const hint = q<HTMLElement>('.meeting-hint');
  const sealNext = q<HTMLElement>('.seal-next');
  const tut = q<HTMLElement>('.tutorial');
  let missTimer = 0;
  let lastSealKey = '';
  let hintTimer = 0;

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
    /** The seal strip: steps so far and the time left. */
    setSeal(s: SealState, sealMs = DEFAULT_CONFIG.sealMs) {
      seal.hidden = !s.active;
      if (!s.active) {
        lastSealKey = '';
        return;
      }
      const key = s.steps.join(',');
      if (key !== lastSealKey || !sealSteps.textContent) {
        lastSealKey = key;
        sealSteps.textContent = 'Seal: ' + [0, 1, 2].map((i) => (s.steps[i] ? EMOJI[s.steps[i]] : '_')).join(' ');
        sealNext.textContent = 'Next: ' + nextSteps(s.steps).map((n) => `${EMOJI[n.sign]} ${n.name}`).join(' · ');
      }
      sealBar.style.transform = `scaleX(${s.remainingMs / sealMs})`;
    },
    /** Briefly marks the seal strip when a step fits no combo (it is ignored). */
    flashSealMiss() {
      seal.classList.remove('miss');
      void seal.offsetWidth; // restart the animation
      seal.classList.add('miss');
      clearTimeout(missTimer);
      missTimer = window.setTimeout(() => seal.classList.remove('miss'), 500);
    },
    /** Shows tutorial step `i` of `n` (null hides it). Next is labelled Done on the last step. */
    setTutorial(text: string | null, i = 0, n = 0) {
      tut.hidden = text === null;
      if (text === null) return;
      q<HTMLElement>('.tut-text').textContent = text;
      q<HTMLElement>('.tut-count').textContent = `${i + 1} / ${n}`;
      q<HTMLElement>('.tut-next').textContent = i === n - 1 ? 'Done' : 'Next';
      q<HTMLElement>('.tut-skip').hidden = i === n - 1;
    },
    onTutorial(next: () => void, skip: () => void, help: () => void) {
      q<HTMLButtonElement>('.tut-next').addEventListener('click', next);
      q<HTMLButtonElement>('.tut-skip').addEventListener('click', skip);
      on('help', help);
    },
    /** Highlights the combo steps matched so far in the Jutsu list. */
    setComboProgress(steps: FrameSign[]) {
      list.querySelectorAll<HTMLElement>('.combos li').forEach((li) => {
        const combo = COMBOS.find((c) => c.effect === li.dataset.effect)!;
        const ok = steps.length > 0 && steps.every((s, i) => combo.steps[i] === s);
        li.classList.toggle('live', ok);
        li.querySelectorAll<HTMLElement>('span').forEach((sp) =>
          sp.classList.toggle('hit', ok && Number(sp.dataset.i) < steps.length),
        );
      });
    },
    onToggleList: (cb: (on: boolean) => void = () => {}) =>
      toggle('list', '', '', (v) => {
        list.hidden = !v;
        cb(v);
      }),
    /** Meeting mode hides everything but the picture (errors and the capture countdown still show). */
    setMeetingMode(on: boolean) {
      document.body.classList.toggle('meeting', on);
      clearTimeout(hintTimer);
      hint.hidden = !on;
      if (on) hintTimer = window.setTimeout(() => (hint.hidden = true), 2500);
    },
    onToggleMeeting: (cb: () => void) => on('meeting', cb),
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
