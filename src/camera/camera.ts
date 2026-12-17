import { isAndroid } from '../platform';

export type Facing = 'user' | 'environment';

export async function startCamera(facing: Facing): Promise<HTMLVideoElement> {
  const android = isAndroid();
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: {
      facingMode: facing,
      width: { ideal: android ? 640 : 1280 },
      height: { ideal: android ? 480 : 720 },
    },
  });
  const video = document.createElement('video');
  video.playsInline = true;
  video.muted = true;
  video.srcObject = stream;
  await video.play();
  if (!video.videoWidth) await new Promise((r) => video.addEventListener('loadedmetadata', r, { once: true }));
  return video;
}

export function stopCamera(video: HTMLVideoElement): void {
  const stream = video.srcObject as MediaStream | null;
  stream?.getTracks().forEach((t) => t.stop());
  video.srcObject = null;
}

export function cameraErrorMessage(err: unknown): string {
  const name = (err as { name?: string } | undefined)?.name;
  if (name === 'NotAllowedError' || name === 'SecurityError')
    return 'Camera permission was blocked. Allow camera access for Jutsu Cam, then press Retry.';
  if (name === 'NotFoundError' || name === 'OverconstrainedError')
    return 'No camera was found. Connect a camera, then press Retry.';
  if (name === 'NotReadableError')
    return "Couldn't start the camera because another app is using it. Close that app, then press Retry.";
  return "Couldn't start the camera. Press Retry to try again.";
}
