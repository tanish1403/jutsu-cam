import { ACTION_INFO } from '../gestures/resolve';
import { ACTIONS, type Action, type SignStore } from '../gestures/signModel';
import { isAndroid } from '../platform';
import type { HandInput, Pt } from '../types';

/** The jutsu rows in the ☰ list, in the order shown (eyesOff is a fixed gesture, listed separately). */
const LIST_ACTIONS = ACTIONS.filter((a) => a !== 'eyesOff');
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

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
    <div class="tutorial" hidden><p class="tut-text"></p><div class="tut-row"><span class="tut-count"></span><button class="tut-skip">Skip</button><button class="tut-next">Next</button></div></div>
    <aside class="list" hidden>
      <h2>Jutsu <small>hold a sign ½ s · again to turn off</small></h2>
      <ul class="signs"></ul>
      <p class="fixed"><b>🙈</b> Palm over your eyes: eyes off</p>
      <div class="rec" hidden><p class="rec-text"></p><div class="rec-bar"><i></i></div>
        <div class="rec-ask" hidden><button class="rec-save">Save anyway</button><button class="rec-retry">Try again</button></div></div>
      <p class="note">📷 needs Capture room first. Your own signs are saved on this device.</p>
      <button class="reset-all">Reset all signs</button>
    </aside>
    <div class="meeting-hint" hidden>${isAndroid() ? 'Meeting mode: double-tap to exit' : 'Meeting mode: press M or Esc (or double-click) to exit'}</div>
    <div class="countdown" hidden></div>
    <div class="panel" hidden><p class="msg"></p><button class="retry">Retry</button></div>
    <nav class="toolbar">
      <button data-act="capture" aria-label="Capture room" title="Capture the empty room (needed for jutsu marked 📷)">📷<span class="lbl"> Capture room</span></button>
      <button data-act="switch" title="Switch camera">🔄</button>
      <button data-act="sound" title="Sound on/off" aria-pressed="true">🔊</button>
      <button data-act="list" title="Jutsu list and your own signs" aria-pressed="false">☰</button>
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

  const list = q<HTMLElement>('.list');
  const hint = q<HTMLElement>('.meeting-hint');
  const tut = q<HTMLElement>('.tutorial');
  let hintTimer = 0;

  let toastTimer = 0;
  let retryFn: (() => void) | null = null;
  q<HTMLButtonElement>('.retry').addEventListener('click', () => {
    panel.hidden = true;
    retryFn?.();
  });

  return {
    /** The hold badge: the jutsu the held sign will fire (recorded signs show ✋ instead of the default emoji). */
    setSign(action: Action | null, progress: number, recorded = false) {
      badge.hidden = action === null;
      if (action) label.textContent = `${recorded ? '✋' : ACTION_INFO[action].emoji} ${ACTION_INFO[action].name}`;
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
    /** Fills the ☰ list: one row per jutsu with its sign, Record, and Reset when the user recorded their own. */
    renderSigns(store: SignStore, onRecord: (a: Action) => void, onReset: (a: Action) => void) {
      const ul = q<HTMLElement>('.signs');
      ul.innerHTML = LIST_ACTIONS.map((a) => {
        const info = ACTION_INFO[a];
        const mine = !!store.signs[a];
        return `<li data-action="${a}"><b>${mine ? '✋' : info.emoji}</b><span class="nm">${esc(info.name)}${info.plate ? ' 📷' : ''}${mine ? '<small>your sign</small>' : ''}</span>
          <button class="rec-btn" data-act="record">Record</button>${mine ? '<button class="rec-btn" data-act="reset">Reset</button>' : ''}</li>`;
      }).join('');
      ul.querySelectorAll<HTMLButtonElement>('button').forEach((b) =>
        b.addEventListener('click', () => {
          const a = b.closest('li')!.dataset.action as Action;
          (b.dataset.act === 'record' ? onRecord : onReset)(a);
        }),
      );
      q<HTMLButtonElement>('.reset-all').hidden = Object.keys(store.signs).length === 0;
    },
    onResetAll: (cb: () => void) => q<HTMLButtonElement>('.reset-all').addEventListener('click', cb),
    /** The recording status in the ☰ list (null hides it). */
    setRecording(text: string | null, progress = 0) {
      const box = q<HTMLElement>('.rec');
      box.hidden = text === null;
      if (text === null) return;
      q<HTMLElement>('.rec-text').textContent = text;
      q<HTMLElement>('.rec-bar i').style.transform = `scaleX(${progress})`;
      list.hidden = false;
      q<HTMLElement>('[data-act="list"]').setAttribute('aria-pressed', 'true');
    },
    /** Asks whether to keep a sign that looks like another jutsu's. Resolves true for Save anyway. */
    askConflict(name: string): Promise<boolean> {
      const ask = q<HTMLElement>('.rec-ask');
      this.setRecording(`This looks like ${name}'s sign.`, 1);
      ask.hidden = false;
      return new Promise((resolve) => {
        const done = (v: boolean) => {
          ask.hidden = true;
          save.removeEventListener('click', yes);
          retry.removeEventListener('click', no);
          resolve(v);
        };
        const yes = () => done(true);
        const no = () => done(false);
        const save = q<HTMLButtonElement>('.rec-save');
        const retry = q<HTMLButtonElement>('.rec-retry');
        save.addEventListener('click', yes);
        retry.addEventListener('click', no);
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
