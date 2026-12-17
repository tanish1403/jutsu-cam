/** True on Android, both in Chrome and inside the Capacitor app's WebView. */
export const isAndroid = (): boolean => typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent);
export const maxClones = (): 2 | 4 => (isAndroid() ? 2 : 4);
/** Width the segmentation model runs at. */
export const segWidth = (): number => (isAndroid() ? 256 : 512);
/** Fire Breath particle pool size. */
export const maxFireParticles = (): number => (isAndroid() ? 200 : 400);
/** Raven Scatter flock size. */
export const maxRavens = (): number => (isAndroid() ? 30 : 60);
