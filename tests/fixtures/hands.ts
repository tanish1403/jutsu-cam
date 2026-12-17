import type { HandInput, Pt } from '../../src/types';

export type FingerFlags = { thumb?: boolean; index?: boolean; middle?: boolean; ring?: boolean; pinky?: boolean };

const WRIST = { x: 0.5, y: 0.85 };
/** Point at angle `a` (radians from straight up, + is right) and distance `r` from the wrist. */
const at = (a: number, r: number): Pt => ({ x: WRIST.x + Math.sin(a) * r, y: WRIST.y - Math.cos(a) * r, z: 0 });

const FINGER_ANGLES = { index: -0.25, middle: -0.08, ring: 0.08, pinky: 0.25 } as const;

/** Builds 21 MediaPipe-style hand landmarks with the given fingers extended (unlisted = curled). */
export function makeHand(f: FingerFlags, handedness: 'Left' | 'Right' = 'Right'): HandInput {
  const lm: Pt[] = new Array(21);
  lm[0] = at(0, 0);

  // Thumb: CMC 1, MCP 2, IP 3, TIP 4
  lm[1] = at(-0.9, 0.04);
  lm[2] = at(-0.9, 0.08);
  if (f.thumb) {
    lm[3] = at(-1.0, 0.125);
    lm[4] = at(-1.1, 0.17);
  } else {
    const idxMcp = at(FINGER_ANGLES.index, 0.12);
    lm[3] = at(-0.6, 0.1);
    lm[4] = { x: idxMcp.x + 0.01, y: idxMcp.y + 0.02, z: 0 };
  }

  (['index', 'middle', 'ring', 'pinky'] as const).forEach((name, i) => {
    const a = FINGER_ANGLES[name];
    const mcp = 5 + i * 4;
    lm[mcp] = at(a, 0.12);
    lm[mcp + 1] = at(a, 0.17); // PIP
    if (f[name]) {
      lm[mcp + 2] = at(a, 0.21);
      lm[mcp + 3] = at(a, 0.25);
    } else {
      lm[mcp + 2] = at(a, 0.13);
      lm[mcp + 3] = at(a, 0.11);
    }
  });
  return { landmarks: lm, handedness };
}
