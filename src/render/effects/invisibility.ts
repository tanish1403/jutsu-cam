import type { Stage } from '../stage';

const FADE_MS = 500;

/** Fades the composite shader's invisibility in and out. Needs uMask and uPlate set on the stage. */
export function createInvisibility(stage: Stage) {
  let target = 0;
  let value = 0;
  let last = 0;
  return {
    setActive(on: boolean) {
      target = on ? 1 : 0;
    },
    update(tMs: number) {
      const dt = last ? tMs - last : 0;
      last = tMs;
      const stepAmt = dt / FADE_MS;
      value = target > value ? Math.min(target, value + stepAmt) : Math.max(target, value - stepAmt);
      stage.composite.uniforms.uInvis.value = value;
      stage.composite.uniforms.uTime.value = tMs / 1000;
    },
    active: () => value > 0,
  };
}
