import './style.css';
import { sfx } from './audio/sfx';
import { cameraErrorMessage, startCamera, stopCamera, type Facing } from './camera/camera';
import { ACTION_INFO, defaultAction, resolveAction, type EyeSpot } from './gestures/resolve';
import { buildRecording, conflictWith, loadStore, type Action, type SignStore } from './gestures/signModel';
import { TUTORIAL, tutorialNext } from './ui/tutorialSteps';
import { createRecorder } from './ui/recorder';
import { createMachine } from './gestures/machine';
import { maxClones, segWidth } from './platform';
import { createClones } from './render/effects/clones';
import { createEyes } from './render/effects/eyes';
import { createFireball } from './render/effects/fireball';
import { mouthPoint } from './render/effects/fireballPhase';
import { createInvisibility } from './render/effects/invisibility';
import { createRavens } from './render/effects/ravens';
import { createShadowFlame } from './render/effects/shadowFlame';
import { createVortex } from './render/effects/vortex';
import { createSmoke } from './render/effects/smoke';
import { createSubstitution } from './render/effects/substitution';
import { createMaskTexture } from './render/maskTexture';
import { createPlate } from './render/plate';
import { createStage, type Stage } from './render/stage';
import { createFace, eyeGeometry } from './tracking/face';
import { createHands } from './tracking/hands';
import { createSegmenter, maskBBox, type BBox, type Mask } from './tracking/segment';
import { loadVision, type Vision } from './tracking/vision';
import { createHud } from './ui/hud';
import type { BodyMode, HandInput, MachineEvent, Pt } from './types';
import { createSizeWatcher, singleFlight } from './util/flow';
import { createDoubleTap } from './util/doubleTap';
import { createExclusive } from './util/exclusive';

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
let switching = false;
const videoSizeWatch = createSizeWatcher();
let prevFrame = 0;
let fpsAvg = 0;
let handResult: HandInput[] = [];
let faceResult: Pt[] | null = null;
let maskResult: Mask | null = null;
let prevBody: BodyMode = 'none';
let machineEye: import('./types').EyeMode = 'none';
/** Where the eyes were last seen (normalised), kept for 1 s: the face tracker often loses the face under a covering hand. */
let lastEyes: (EyeSpot & { t: number }) | null = null;
const EYES_MEMORY_MS = 1000;

// The user's own recorded signs.
const SIGNS_KEY = 'jutsuCam.customSigns';
const readSigns = () => {
  try {
    return loadStore(localStorage.getItem(SIGNS_KEY));
  } catch {
    return loadStore(null);
  }
};
let store: SignStore = readSigns();
function saveSigns() {
  try {
    localStorage.setItem(SIGNS_KEY, JSON.stringify(store));
  } catch {
    hud.showToast('Couldn’t save your signs on this device.', 3000);
  }
  renderSigns();
}
const recorder = createRecorder();
let recHideTimer = 0;

function createEffects(s: Stage) {
  const maskTex = createMaskTexture();
  s.composite.uniforms.uMask.value = maskTex.texture;
  const smoke = createSmoke(s);
  return {
    plate: createPlate(s),
    maskTex,
    eyes: createEyes(s),
    invisibility: createInvisibility(s),
    smoke,
    clones: createClones(s, maskTex.texture),
    substitution: createSubstitution(s, smoke),
    fireball: createFireball(s),
    ravens: createRavens(s, smoke),
    shadowFlame: createShadowFlame(s),
    vortex: createVortex(s),
  };
}

/** Starts (or restarts) the camera. Overlapping calls (Retry spam, double taps) share one run. */
const boot = singleFlight(async () => {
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
    // Load face tracking quietly in the background so eyes and Fire Breath start without a wait.
    if (!face.value && !face.loading) {
      face.loading = true;
      createFace(vision).then((m) => (face.value = m));
    }
    hud.showToast('Ready! Hold a sign for half a second.', 2500);
  }
});

/** The camera image changed (switched camera, or rotated): the captured room no longer lines up. */
function cameraChanged() {
  machine.cancelBody();
  prevBody = 'none';
  fx?.plate.clear();
  fx?.substitution.cancel();
  fx?.fireball.cancel();
  fx?.ravens.cancel();
  fx?.vortex.cancel();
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

function onEvent(ev: MachineEvent, t: number) {
  if (!stage || !fx) return;
  const { w, h } = stage.size();
  if (ev.type === 'needPlate') {
    hud.showPlatePrompt();
    return;
  }
  if (ev.type === 'off') {
    if (ev.effect === 'eyes' || ev.effect === 'moon') sfx.poof();
    else if (ev.effect !== 'swap') {
      fx.smoke.spawn(w / 2, h / 2, Math.min(w, h) * 0.2);
      sfx.poof();
    }
    return; // Swap's slide back is handled where the body mode changes
  }
  if (ev.type !== 'trigger') return; // eyeStage: the trigger already played its sound
  switch (ev.effect) {
    case 'eyes':
    case 'moon':
    case 'invisible':
      sfx.shimmer();
      break;
    case 'clones':
      for (const dx of fx.clones.positions()) fx.smoke.spawn(w * (0.5 + dx), h * 0.55, Math.min(w, h) * 0.3);
      sfx.poof();
      break;
    case 'shadowFlame':
      sfx.roar(1200);
      break;
    case 'vortex':
      startAtUser(t, 'vortex', (box) => fx!.vortex.start(box, t));
      break;
    case 'ravens':
      startAtUser(t, 'ravens', (box) => {
        fx!.ravens.start(box, t);
        sfx.flutter();
        sfx.poof();
      });
      break;
    case 'fireball':
      fx.fireball.start(t);
      sfx.whoosh();
      sfx.roar(3000);
      break;
    case 'cancel':
      fx.smoke.spawn(w / 2, h / 2, Math.min(w, h) * 0.35);
      sfx.poof();
      break;
    // swap starts where the body mode changes (see followSwap)
  }
}

/** Keeps the Swap crate in step with the body mode: on → find the user and swap; off → slide back in. */
function followSwap(body: BodyMode, t: number) {
  if (!fx || !stage) return;
  if (body === 'swap' && prevBody !== 'swap') {
    const w = stage.size().w;
    const ok = startAtUser(t, 'substitution', (box) => {
      const cx = stage!.toScreen({ x: box.x + box.w / 2, y: 0 }).x;
      fx!.substitution.start(box, cx < w / 2 ? 1 : -1, t);
    });
    if (!ok) machine.cancelBody();
  } else if (body !== 'swap' && prevBody === 'swap' && fx.substitution.active()) {
    fx.substitution.end(t);
  }
  prevBody = body === 'swap' && !fx.substitution.active() ? 'none' : body;
}

/** Finds where the user is right now and starts a one-shot body effect there. */
function startAtUser(t: number, kind: 'substitution' | 'ravens' | 'vortex', begin: (box: BBox) => void): boolean {
  if (!stage || !fx) return false;
  const { w, h } = stage.size();
  if (segmenter.value && video) {
    maskResult = segmenter.value.segment(video, t); // each model keeps its own increasing clock
    if (maskResult) fx.maskTex.update(maskResult);
  } else ensure(segmenter, 'body tracking', (v) => createSegmenter(v, segWidth()));
  const box = maskResult && maskBBox(maskResult.mask, maskResult.w, maskResult.h);
  if (box) {
    // Only one one-shot at a time: they share the uniform that hides the user.
    const group = createExclusive({ substitution: fx.substitution, ravens: fx.ravens, vortex: fx.vortex });
    group.cancelOthers(kind);
  }
  if (!box) {
    // Nobody found (or body tracking still loading): just a puff of smoke.
    fx.smoke.spawn(w / 2, h / 2, Math.min(w, h) * 0.35);
    sfx.poof();
    return false;
  }
  begin(box);
  return true;
}

// Recording your own sign (☰ list → Record).
function renderSigns() {
  hud.renderSigns(store, startRecording, (a) => {
    delete store.signs[a];
    saveSigns();
  });
}
function startRecording(a: Action) {
  if (!hands) {
    hud.showToast('Hand tracking is still loading…', 2000);
    return;
  }
  clearTimeout(recHideTimer);
  recorder.start(a, performance.now());
}
function finishRecording(a: Action, frames: HandInput[][]) {
  const rec = buildRecording(frames);
  if (!rec) return;
  const defaultOf = (hs: HandInput[]) => {
    const d = defaultAction(hs);
    return d && !store.signs[d] ? d : null;
  };
  const save = () => {
    store = { version: 1, signs: { ...store.signs, [a]: rec } };
    saveSigns();
    hud.setRecording(`Saved! Show your sign to use ${ACTION_INFO[a].name}.`, 1);
    recHideTimer = window.setTimeout(() => hud.setRecording(null), 3000);
  };
  const clash = conflictWith(store, a, rec, frames, defaultOf);
  if (!clash) return save();
  hud.askConflict(ACTION_INFO[clash].name).then((yes) => (yes ? save() : startRecording(a)));
}
function showRecorder(t: number) {
  const r = recorder.step(handResult, t);
  if (r.phase === 'countdown') hud.setRecording(`Get ready to show your sign for ${ACTION_INFO[r.action!].name}… ${r.countdown}`, 0);
  else if (r.phase === 'recording') hud.setRecording('Hold your sign steady…', r.progress);
  else if (r.phase === 'failed') {
    hud.setRecording('No hand seen — try again.', 0);
    recHideTimer = window.setTimeout(() => hud.setRecording(null), 3000);
  } else if (r.phase === 'done') finishRecording(r.action!, r.frames!);
}
renderSigns();
hud.onResetAll(() => {
  store = { version: 1, signs: {} };
  saveSigns();
  hud.showToast('All signs are back to the defaults.', 2500);
});

// Guided tutorial: shown on first run, replayed with ❓.
const TUTORIAL_KEY = 'jutsuCam.tutorialDone.v2'; // v2: the signs changed, so everyone sees the new guide once
let tutorialAt: number | null = null;
function showTutorial(i: number | null) {
  tutorialAt = i !== null && i < TUTORIAL.length ? i : null;
  hud.setTutorial(tutorialAt === null ? null : TUTORIAL[tutorialAt].text, tutorialAt ?? 0, TUTORIAL.length);
  if (tutorialAt === null) {
    try {
      localStorage.setItem(TUTORIAL_KEY, '1');
    } catch {
      /* storage unavailable: show it again next time */
    }
  }
}
function onTutorialEvent(ev: MachineEvent) {
  if (tutorialAt === null) return;
  const i = tutorialNext(tutorialAt, ev);
  if (i !== tutorialAt) showTutorial(i);
}
hud.onTutorial(
  () => tutorialAt !== null && showTutorial(tutorialAt + 1),
  () => showTutorial(null),
  () => showTutorial(0),
);
let tutorialSeen = false;
try {
  tutorialSeen = localStorage.getItem(TUTORIAL_KEY) === '1';
} catch {
  /* ignore */
}
if (!tutorialSeen) showTutorial(0);

function frame(t: number) {
  if (!stage || !fx) return;
  const dt = prevFrame ? t - prevFrame : 16;
  if (prevFrame) fpsAvg = fpsAvg * 0.9 + (1000 / Math.max(1, dt)) * 0.1;
  prevFrame = t;

  const ts = t; // each tracking model makes its own timestamps strictly increasing
  const newFrame = !!(video && hands && video.readyState >= 2 && video.currentTime !== lastVideoTime);
  if (newFrame) {
    lastVideoTime = video!.currentTime;
    handResult = hands!.detect(video!, ts);
  }

  const vsNow = stage.videoSize();
  if (videoSizeWatch.changed(vsNow.w, vsNow.h)) cameraChanged();

  // While recording a sign, jutsu don't fire.
  const recording = recorder.active();
  if (recording) showRecorder(t);
  const eyesOn = machineEye !== 'none';
  const spot = lastEyes && t - lastEyes.t < EYES_MEMORY_MS ? lastEyes : null;
  const action = recording ? null : resolveAction(handResult, store, eyesOn, spot);
  const out = machine.step(action, t, fx.plate.has());
  const shown = out.hold.action ?? action;
  hud.setSign(shown, out.hold.progress, !!shown && !!store.signs[shown]);
  out.events.forEach((ev) => {
    onEvent(ev, t);
    onTutorialEvent(ev);
  });
  const { eye, body } = out.state;
  machineEye = eye;
  followSwap(body, t);

  // Face tracking only while an eye mode or Fire Breath is on.
  if (eye !== 'none' || fx.fireball.active()) {
    ensure(face, 'face tracking', createFace);
    if (face.value && newFrame) faceResult = face.value.detect(video!, ts);
  } else faceResult = null;
  const vs = stage.videoSize();
  const geom = faceResult ? eyeGeometry(faceResult, vs.w / vs.h) : null;
  if (geom && faceResult) {
    const width = Math.max(0.04, Math.hypot(faceResult[33].x - faceResult[133].x, faceResult[33].y - faceResult[133].y));
    lastEyes = { centers: [geom.left.center, geom.right.center], width, t };
  }
  fx.eyes.update(eye, geom, t);
  const mouth = faceResult && mouthPoint(faceResult);
  let facePx = 0; // screen distance between the outer eye corners: sets the flame size
  if (mouth && faceResult) {
    const a = stage.toScreen(faceResult[33]);
    const b = stage.toScreen(faceResult[263]);
    facePx = Math.hypot(a.x - b.x, a.y - b.y);
  }
  fx.fireball.update(t, dt, mouth ? stage.toScreen(mouth) : null, facePx);

  // Segmentation only while a body effect is on (or still fading out). Body modes pause during a one-shot.
  const oneShotActive = fx.substitution.active() || fx.ravens.active() || fx.vortex.active();
  fx.invisibility.setActive(body === 'invisible' && !!segmenter.value && !oneShotActive);
  fx.clones.setActive(body === 'clones' && !!segmenter.value && !oneShotActive, maxClones());
  fx.shadowFlame.setActive(body === 'shadowFlame' && !!segmenter.value && !oneShotActive);
  const needMask = body !== 'none' || fx.invisibility.active() || fx.shadowFlame.active() || oneShotActive;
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
  fx.shadowFlame.update(t);
  fx.clones.update(t);
  fx.substitution.update(t);
  fx.ravens.update(t);
  fx.vortex.update(t);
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
hud.onToggleList();

// Meeting mode: hide the HUD so a screen capture (OBS Virtual Camera) shows only the picture.
let meeting = false;
function setMeeting(on: boolean) {
  meeting = on;
  hud.setMeetingMode(on);
  window.jutsuDesktop?.setMeetingAspect(on);
}
hud.onToggleMeeting(() => setMeeting(!meeting));
// Phones have no M or Esc key: a double tap anywhere leaves Meeting mode.
const doubleTap = createDoubleTap(350);
window.addEventListener('pointerdown', (e) => {
  if (meeting && doubleTap.tap(e.timeStamp)) setMeeting(false);
});
window.addEventListener('keydown', (e) => {
  if (e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
  if (e.key === 'm' || e.key === 'M') setMeeting(!meeting);
  else if (e.key === 'Escape' && meeting) setMeeting(false);
});
hud.onCaptureRoom(() => {
  if (!fx) return;
  hud.showToast('Step out of view…', 3000);
  fx.plate.capture((n) => hud.showCountdown(n)).then(() => {
    hud.showToast('Room captured! Step back in.', 2500);
    ensure(segmenter, 'body tracking', (v) => createSegmenter(v, segWidth())); // ready for body effects
  });
});
hud.onSwitchCamera(async () => {
  if (switching) return; // ignore extra taps until this switch finishes
  switching = true;
  try {
    await boot(); // let any start-up in progress finish first
    if (video) stopCamera(video);
    video = null;
    facing = facing === 'user' ? 'environment' : 'user';
    cameraChanged();
    await boot();
  } finally {
    switching = false;
  }
});

boot();
