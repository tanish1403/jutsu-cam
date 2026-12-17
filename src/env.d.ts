declare module '*.glsl?raw' {
  const src: string;
  export default src;
}

interface Window {
  /** Only in the Windows app (Electron preload). */
  jutsuDesktop?: { setMeetingAspect(on: boolean): void };
}
