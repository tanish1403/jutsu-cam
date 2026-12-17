import * as THREE from 'three';
import { coverFit, normToScreen } from '../camera/coords';
import type { Pt } from '../types';
import vert from './shaders/fullscreen.vert.glsl?raw';
import frag from './shaders/composite.frag.glsl?raw';
import copyFrag from './shaders/copy.frag.glsl?raw';

export type Stage = ReturnType<typeof createStage>;

/**
 * Two layers:
 *  - the composite layer: a full-screen shader drawing the camera image (and, later, body effects);
 *  - the overlay layer: meshes in screen pixels (y down) for eyes, smoke, the decoy crate, etc.
 */
export function createStage(canvas: HTMLCanvasElement, video: HTMLVideoElement, mirrored: boolean) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, stencil: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.autoClear = false;

  let videoEl = video;
  let mirror = mirrored;
  // Colours pass through untouched everywhere (no sRGB decode/encode), so the live video,
  // snapshots of it in render targets, and overlay colours all match.
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  // A VideoTexture only refreshes from the element it was created with, so a new camera needs a new texture.
  const makeVideoTex = (v: HTMLVideoElement) => {
    const t = new THREE.VideoTexture(v);
    t.colorSpace = THREE.NoColorSpace;
    return t;
  };
  let videoTex = makeVideoTex(videoEl);

  const composite = new THREE.ShaderMaterial({
    vertexShader: vert,
    fragmentShader: frag,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      uVideo: { value: videoTex },
      uScreen: { value: new THREE.Vector2() },
      uFitSize: { value: new THREE.Vector2() },
      uFitOffset: { value: new THREE.Vector2() },
      uMirror: { value: mirror ? 1 : 0 },
      uMask: { value: null as THREE.Texture | null },
      uPlate: { value: null as THREE.Texture | null },
      uTime: { value: 0 },
      uInvis: { value: 0 },
      uC0: { value: null as THREE.Texture | null },
      uC1: { value: null as THREE.Texture | null },
      uC2: { value: null as THREE.Texture | null },
      uC3: { value: null as THREE.Texture | null },
      uCM0: { value: null as THREE.Texture | null },
      uCM1: { value: null as THREE.Texture | null },
      uCM2: { value: null as THREE.Texture | null },
      uCM3: { value: null as THREE.Texture | null },
      uCloneOff: { value: new THREE.Vector4() },
      uCloneCount: { value: 0 },
      uCloneScale: { value: 0.95 },
      uClonesAlpha: { value: 0 },
      uShadowFlame: { value: 0 },
      uVortex: { value: 0 },
      uVortexCenter: { value: new THREE.Vector2() },
      uVortexRadius: { value: 0.3 },
      uHide: { value: 0 },
      uSubShow: { value: 0 },
      uSubShift: { value: 0 },
    },
  });
  const compScene = new THREE.Scene();
  compScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), composite));
  const compCam = new THREE.Camera();

  // Full-screen copy pass, used to snapshot textures into render targets.
  const copyMat = new THREE.ShaderMaterial({
    vertexShader: vert,
    fragmentShader: copyFrag,
    depthTest: false,
    depthWrite: false,
    uniforms: { uSrc: { value: null as THREE.Texture | null }, uFlipY: { value: 0 } },
  });
  const copyScene = new THREE.Scene();
  copyScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), copyMat));

  // Overlay: screen pixels, origin top-left, y down. Materials here must be DoubleSide (the flip reverses winding).
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(0, 1, 0, 1, -100, 100);

  const size = () => ({ w: window.innerWidth, h: window.innerHeight });
  const videoSize = () => ({ w: videoEl.videoWidth || 640, h: videoEl.videoHeight || 480 });

  function resize() {
    const { w, h } = size();
    renderer.setSize(w, h, false);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    camera.right = w;
    camera.bottom = h;
    camera.updateProjectionMatrix();
    const fit = coverFit(videoSize(), { w, h });
    composite.uniforms.uScreen.value.set(w, h);
    composite.uniforms.uFitSize.value.set(fit.w, fit.h);
    composite.uniforms.uFitOffset.value.set(fit.x, fit.y);
  }
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 200));
  videoEl.addEventListener('resize', resize);
  resize();

  let frameCb: ((tMs: number) => void) | null = null;
  renderer.setAnimationLoop((t) => frameCb?.(t));

  return {
    renderer,
    scene,
    camera,
    composite,
    get videoTex() {
      return videoTex;
    },
    size,
    videoSize,
    mirrored: () => mirror,
    video: () => videoEl,
    /** Normalised video point → screen px (same mapping the composite shader uses). */
    toScreen: (p: Pt) => normToScreen(p, videoSize(), size(), mirror),
    setMirrored(m: boolean) {
      mirror = m;
      composite.uniforms.uMirror.value = m ? 1 : 0;
    },
    setVideo(v: HTMLVideoElement) {
      videoEl.removeEventListener('resize', resize);
      videoEl = v;
      videoTex.dispose();
      videoTex = makeVideoTex(v);
      composite.uniforms.uVideo.value = videoTex;
      v.addEventListener('resize', resize);
      resize();
    },
    /** Copies `src` into `target` so it is stored like the video texture (top row at v=1). */
    copyTexture(src: THREE.Texture, target: THREE.WebGLRenderTarget, srcTopRowFirst = false) {
      copyMat.uniforms.uSrc.value = src;
      copyMat.uniforms.uFlipY.value = srcTopRowFirst ? 1 : 0;
      const prev = renderer.getRenderTarget();
      renderer.setRenderTarget(target);
      renderer.render(copyScene, compCam);
      renderer.setRenderTarget(prev);
    },
    onFrame(cb: (tMs: number) => void) {
      frameCb = cb;
    },
    render() {
      renderer.clear(true, true, true);
      renderer.render(compScene, compCam);
      renderer.render(scene, camera);
    },
  };
}
