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
  /** A sustained fire roar: low-passed noise with a slow flutter. */
  roar(durationMs: number) {
    const c = audio();
    if (!c) return;
    const t = c.currentTime;
    const d = durationMs / 1000;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 700;
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.45, t + 0.15);
    g.gain.setValueAtTime(0.45, t + Math.max(0.15, d - 0.4));
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    const lfo = c.createOscillator();
    const depth = c.createGain();
    lfo.frequency.value = 7;
    depth.gain.value = 0.12;
    lfo.connect(depth).connect(g.gain);
    const s = noiseSource(c);
    s.loop = true;
    s.connect(f).connect(g).connect(c.destination);
    s.start(t);
    lfo.start(t);
    s.stop(t + d);
    lfo.stop(t + d);
  },
  /** Wing flutter: short noise bursts pulsing at ~18 Hz for 0.6 s. */
  flutter() {
    const c = audio();
    if (!c) return;
    const t = c.currentTime;
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1200;
    f.Q.value = 0.8;
    const g = envelope(c, 0.5, 0.02, 0.6);
    const am = c.createGain();
    am.gain.value = 0.5;
    const lfo = c.createOscillator();
    lfo.type = 'square';
    lfo.frequency.value = 18;
    const depth = c.createGain();
    depth.gain.value = 0.5;
    lfo.connect(depth).connect(am.gain);
    const s = noiseSource(c);
    s.connect(f).connect(am).connect(g);
    s.start(t);
    lfo.start(t);
    s.stop(t + 0.65);
    lfo.stop(t + 0.65);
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
