import * as THREE from 'three';
import { coverFit, normToScreen } from '../camera/coords';
import type { Pt } from '../types';
import vert from './shaders/fullscreen.vert.glsl?raw';
import frag from './shaders/composite.frag.glsl?raw';

export type Stage = ReturnType<typeof createStage>;

/**
 * Two layers:
 *  - the composite layer: a full-screen shader drawing the camera image (and, later, body effects);
 *  - the overlay layer: meshes in screen pixels (y down) for eyes, smoke, the log, etc.
 */
export function createStage(canvas: HTMLCanvasElement, video: HTMLVideoElement, mirrored: boolean) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, stencil: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.autoClear = false;

  let videoEl = video;
  let mirror = mirrored;
  const videoTex = new THREE.VideoTexture(videoEl);
  videoTex.colorSpace = THREE.SRGBColorSpace;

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
    },
  });
  const compScene = new THREE.Scene();
  compScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), composite));
  const compCam = new THREE.Camera();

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
    videoTex,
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
      videoEl = v;
      videoTex.image = v;
      videoTex.needsUpdate = true;
      v.addEventListener('resize', resize);
      resize();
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
