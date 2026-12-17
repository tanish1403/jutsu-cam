/** Sound effects synthesised with Web Audio — no audio files. */
let ctx: AudioContext | null = null;
let enabled = true;
let noise: AudioBuffer | null = null;

function audio(): AudioContext | null {
  if (!enabled) return null;
  ctx ??= new AudioContext();
  if (ctx.state === 'suspended') void ctx.resume();
  if (!noise) {
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return ctx;
}

// Browsers only start audio after a user gesture; unlock on the first tap or key press.
if (typeof window !== 'undefined') {
  const unlock = () => audio();
  window.addEventListener('pointerdown', unlock, { once: true });
  window.addEventListener('keydown', unlock, { once: true });
}

function envelope(c: AudioContext, peak: number, attack: number, release: number) {
  const g = c.createGain();
  const t = c.currentTime;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + release);
  g.connect(c.destination);
  return g;
}

function noiseSource(c: AudioContext) {
  const s = c.createBufferSource();
  s.buffer = noise;
  return s;
}

export const sfx = {
  setEnabled(on: boolean) {
    enabled = on;
  },
  /** Filtered white-noise burst. */
  poof() {
    const c = audio();
    if (!c) return;
    const t = c.currentTime;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(3500, t);
    f.frequency.exponentialRampToValueAtTime(250, t + 0.45);
    const s = noiseSource(c);
    s.connect(f).connect(envelope(c, 0.6, 0.01, 0.45));
    s.start(t);
    s.stop(t + 0.5);
  },
  /** Noise through a sweeping band-pass. */
  whoosh() {
    const c = audio();
    if (!c) return;
    const t = c.currentTime;
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 2;
    f.frequency.setValueAtTime(300, t);
    f.frequency.exponentialRampToValueAtTime(2200, t + 0.3);
    f.frequency.exponentialRampToValueAtTime(400, t + 0.6);
    const s = noiseSource(c);
    s.connect(f).connect(envelope(c, 0.5, 0.08, 0.55));
    s.start(t);
    s.stop(t + 0.7);
  },
  /** Short detuned sine chord. */
  shimmer() {
    const c = audio();
    if (!c) return;
    const t = c.currentTime;
    const g = envelope(c, 0.12, 0.02, 0.8);
    for (const [freq, det] of [[880, -6], [1108.7, 4], [1318.5, 8]]) {
      const o = c.createOscillator();
      o.type = 'sine';
      o.frequency.value = freq;
      o.detune.value = det;
      o.connect(g);
      o.start(t);
      o.stop(t + 0.85);
    }
  },
};
