import './style.css';
import { sfx } from './audio/sfx';
import { cameraErrorMessage, startCamera, stopCamera, type Facing } from './camera/camera';
import { classifyFrame } from './gestures/classify';
import { createMachine } from './gestures/machine';
import { maxClones, segWidth } from './platform';
import { createClones } from './render/effects/clones';
import { createEyes } from './render/effects/eyes';
import { createInvisibility } from './render/effects/invisibility';
import { createSmoke } from './render/effects/smoke';
import { createMaskTexture } from './render/maskTexture';
import { createPlate } from './render/plate';
import { createStage, type Stage } from './render/stage';
import { createFace, eyeGeometry } from './tracking/face';
import { createHands } from './tracking/hands';
import { createSegmenter, type Mask } from './tracking/segment';
import { loadVision, type Vision } from './tracking/vision';
import { createHud } from './ui/hud';
import type { HandInput, MachineEvent, Pt } from './types';

type Lazy<T> = { value: T | null; loading: boolean };

const canvas = document.getElementById('stage') as HTMLCanvasElement;
const hud = createHud(document.getElementById('hud')!);
const machine = createMachine();

let facing: Facing = 'user';
let video: HTMLVideoElement | null = null;
let stage: Stage | null = null;
let fx: ReturnType<typeof createEffects> | null = null;
let vision: Vision | null = null;
let hands: Awaited<ReturnType<typeof createHands>> | null = null;
const face: Lazy<Awaited<ReturnType<typeof createFace>>> = { value: null, loading: false };
const segmenter: Lazy<Awaited<ReturnType<typeof createSegmenter>>> = { value: null, loading: false };
let debug = false;
let lastVideoTime = -1;
let lastTs = 0;
let prevFrame = 0;
let fpsAvg = 0;
let handResult: HandInput[] = [];
let faceResult: Pt[] | null = null;
let maskResult: Mask | null = null;

function createEffects(s: Stage) {
  const maskTex = createMaskTexture();
  s.composite.uniforms.uMask.value = maskTex.texture;
  return {
    plate: createPlate(s),
    maskTex,
    eyes: createEyes(s),
    invisibility: createInvisibility(s),
    smoke: createSmoke(s),
    clones: createClones(s, maskTex.texture),
  };
}

async function boot() {
  try {
    video = await startCamera(facing);
  } catch (e) {
    hud.showError(cameraErrorMessage(e), boot);
    return;
  }
  if (!stage) {
    stage = createStage(canvas, video, facing === 'user');
    fx = createEffects(stage);
    stage.onFrame(frame);
  } else {
    stage.setVideo(video);
    stage.setMirrored(facing === 'user');
  }
  if (!hands) {
    hud.showToast('Loading hand tracking…', 0);
    vision = await loadVision();
    hands = await createHands(vision);
    hud.showToast('Ready! Hold a sign for half a second.', 2500);
  }
}

/** Loads a model the first time it's needed, showing a toast meanwhile. */
function ensure<T>(slot: Lazy<T>, what: string, make: (v: Vision) => Promise<T>) {
  if (slot.value || slot.loading || !vision) return;
  slot.loading = true;
  hud.showToast(`Loading ${what}…`, 0);
  make(vision).then((m) => {
    slot.value = m;
    hud.hideToast();
  });
}

function onEvent(ev: MachineEvent) {
  if (!stage || !fx) return;
  const { w, h } = stage.size();
  if (ev.type === 'needPlate') {
    hud.showPlatePrompt();
    return;
  }
  switch (ev.effect) {
    case 'sharingan':
    case 'rinnegan':
      sfx.shimmer();
      break;
    case 'invisible':
      sfx.shimmer();
      break;
    case 'clones':
      for (const dx of fx.clones.positions()) fx.smoke.spawn(w * (0.5 + dx), h * 0.55, Math.min(w, h) * 0.3);
      sfx.poof();
      break;
    case 'cancel':
      fx.smoke.spawn(w / 2, h / 2, Math.min(w, h) * 0.35);
      sfx.poof();
      break;
  }
}

function frame(t: number) {
  if (!stage || !fx) return;
  const dt = prevFrame ? t - prevFrame : 16;
  if (prevFrame) fpsAvg = fpsAvg * 0.9 + (1000 / Math.max(1, dt)) * 0.1;
  prevFrame = t;

  const ts = Math.max(t, lastTs + 1); // MediaPipe needs strictly increasing timestamps
  const newFrame = !!(video && hands && video.readyState >= 2 && video.currentTime !== lastVideoTime);
  if (newFrame) {
    lastVideoTime = video!.currentTime;
    lastTs = ts;
    handResult = hands!.detect(video!, ts);
  }

  const sign = classifyFrame(handResult);
  const out = machine.step(sign, t, fx.plate.has());
  hud.setSign(out.hold.sign === 'none' ? sign : out.hold.sign, out.hold.progress);
  out.events.forEach(onEvent);
  const { eye, body } = out.state;

  // Face tracking only while an eye mode is on.
  if (eye !== 'none') {
    ensure(face, 'face tracking', createFace);
    if (face.value && newFrame) faceResult = face.value.detect(video!, ts);
  } else faceResult = null;
  const vs = stage.videoSize();
  fx.eyes.update(eye, faceResult ? eyeGeometry(faceResult, vs.w / vs.h) : null, t);

  // Segmentation only while a body effect is on (or still fading out).
  fx.invisibility.setActive(body === 'invisible' && !!segmenter.value);
  fx.clones.setActive(body === 'clones' && !!segmenter.value, maxClones());
  const needMask = body !== 'none' || fx.invisibility.active();
  if (needMask) {
    ensure(segmenter, 'body tracking', (v) => createSegmenter(v, segWidth()));
    if (segmenter.value && newFrame) {
      maskResult = segmenter.value.segment(video!, ts);
      if (maskResult) {
        fx.maskTex.update(maskResult);
        fx.clones.push();
      }
    }
  }
  stage.composite.uniforms.uPlate.value = fx.plate.texture();
  fx.invisibility.update(t);
  fx.clones.update(t);
  fx.smoke.update(dt);

  if (debug) {
    hud.drawDebug(handResult, stage.toScreen, faceResult ?? []);
    hud.setFps(fpsAvg);
  }
  stage.render();
}

hud.onToggleDebug((on) => {
  debug = on;
  if (!on) hud.setFps(null);
});
hud.onToggleSound((on) => sfx.setEnabled(on));
hud.onCaptureRoom(() => {
  if (!fx) return;
  hud.showToast('Step out of view…', 3000);
  fx.plate.capture((n) => hud.showCountdown(n)).then(() => hud.showToast('Room captured! Step back in.', 2500));
});
hud.onSwitchCamera(async () => {
  if (video) stopCamera(video);
  facing = facing === 'user' ? 'environment' : 'user';
  machine.cancelBody();
  fx?.plate.clear();
  await boot();
});

boot();
