import './style.css';
import { cameraErrorMessage, startCamera, stopCamera, type Facing } from './camera/camera';
import { classifyFrame } from './gestures/classify';
import { createMachine } from './gestures/machine';
import { createEyes } from './render/effects/eyes';
import { createStage, type Stage } from './render/stage';
import { createFace, eyeGeometry } from './tracking/face';
import { createHands } from './tracking/hands';
import { loadVision, type Vision } from './tracking/vision';
import { createHud } from './ui/hud';
import type { HandInput, Pt } from './types';

const canvas = document.getElementById('stage') as HTMLCanvasElement;
const hud = createHud(document.getElementById('hud')!);
const machine = createMachine();
const plate = { has: () => false, clear() {} }; // replaced in Task 6

let facing: Facing = 'user';
let video: HTMLVideoElement | null = null;
let stage: Stage | null = null;
let vision: Vision | null = null;
let hands: Awaited<ReturnType<typeof createHands>> | null = null;
let face: Awaited<ReturnType<typeof createFace>> | null = null;
let faceLoading = false;
let eyes: ReturnType<typeof createEyes> | null = null;
let debug = false;
let lastVideoTime = -1;
let lastTs = 0;
let handResult: HandInput[] = [];
let faceResult: Pt[] | null = null;
let fpsAvg = 0;
let prevFrame = 0;

async function boot() {
  try {
    video = await startCamera(facing);
  } catch (e) {
    hud.showError(cameraErrorMessage(e), boot);
    return;
  }
  if (!stage) {
    stage = createStage(canvas, video, facing === 'user');
    eyes = createEyes(stage);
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

/** Face tracking only runs while an eye mode is on; the model loads the first time it's needed. */
function trackFace(eyeOn: boolean, newFrame: boolean, ts: number) {
  if (!eyeOn) {
    faceResult = null;
    return;
  }
  if (!face && !faceLoading && vision) {
    faceLoading = true;
    hud.showToast('Loading face tracking…', 0);
    createFace(vision).then((f) => {
      face = f;
      hud.hideToast();
    });
  }
  if (face && newFrame && video) faceResult = face.detect(video, ts);
}

function frame(t: number) {
  if (!stage) return;
  if (prevFrame) fpsAvg = fpsAvg * 0.9 + (1000 / Math.max(1, t - prevFrame)) * 0.1;
  prevFrame = t;
  const ts = Math.max(t, lastTs + 1); // MediaPipe needs strictly increasing timestamps
  const newFrame = !!(video && hands && video.readyState >= 2 && video.currentTime !== lastVideoTime);
  if (newFrame) {
    lastVideoTime = video!.currentTime;
    lastTs = ts;
    handResult = hands!.detect(video!, ts);
  }

  const sign = classifyFrame(handResult);
  const out = machine.step(sign, t, plate.has());
  hud.setSign(out.hold.sign === 'none' ? sign : out.hold.sign, out.hold.progress);
  for (const ev of out.events) {
    if (ev.type === 'needPlate') hud.showPlatePrompt();
  }

  trackFace(out.state.eye !== 'none', newFrame, ts);
  const vs = stage.videoSize();
  eyes?.update(out.state.eye, faceResult ? eyeGeometry(faceResult, vs.w / vs.h) : null, t);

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
hud.onSwitchCamera(async () => {
  if (video) stopCamera(video);
  facing = facing === 'user' ? 'environment' : 'user';
  machine.cancelBody();
  plate.clear();
  await boot();
});

boot();
