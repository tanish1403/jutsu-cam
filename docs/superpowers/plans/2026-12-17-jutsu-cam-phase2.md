# Jutsu Cam Phase 2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add sign toggling, seal mode with combos and a Jutsu list, Meeting mode for OBS Virtual Camera, and four new jutsu (Fireball, Crow Genjutsu, Amaterasu, Kamui) to Jutsu Cam.

**Architecture:**
- **Gesture logic stays pure and unit-tested:**
  - `classify.ts` gains `openBoth`.
  - `machine.ts` gains toggling and seal mode.
  - The new `combos.ts` holds the combo table and the matcher.
- **New one-shot effects:** each gets a pure timeline function (tested) plus a Three.js/shader module, wired into `main.ts` like substitution.
- **Shared hide-the-user uniform:** user-hiding reuses the composite shader's `uSubHide` (renamed `uHide`).

**Tech Stack:** TypeScript, Vite, Vitest, Three.js/GLSL, MediaPipe Tasks Vision, Electron (preload + IPC for 16:9).

**Spec:** `docs/superpowers/specs/2026-12-17-jutsu-cam-phase2-design.md`. Phase 1 spec: `docs/superpowers/specs/2026-12-17-jutsu-cam-design.md`.

## Global Constraints

- **Timing:**
  - Hold 500 ms, cooldown 1000 ms, grace 150 ms. A fired sign must be released before it refires.
  - Seal mode: started by `openBoth` held 500 ms, lasts 4000 ms, each step held 300 ms.
- **Combos (exact):**
  - Fireball: `fist → two → three`
  - Crow Genjutsu: `two → one → fist`
  - Amaterasu: `three → two → one`
  - Kamui: `one → fist → one`
- **Effect types:**
  - Toggles: Sharingan, Rinnegan, invisibility, clones, Amaterasu.
  - One-shots: substitution, Fireball, Crow Genjutsu, Kamui.
- **Plate:** Crow Genjutsu and Kamui need the room plate. Fireball and Amaterasu don't.
- **Art:** procedural only (shaders, or canvas-drawn sprites).
- **Particle caps:**
  - Fireball: 400 on desktop, 200 on Android.
  - Crows: 60 on desktop, 30 on Android.
- **Meeting mode:** hides the toolbar, badge, toasts and debug overlay. It never hides the camera error panel or the capture countdown. The 16:9 window lock is Electron only.
- **Per-model timestamp clocks:** each model's existing clock is used for every call.

## Review Focus

1. **Doing a combo while an eye mode is on.** A combo step `two` must not toggle Sharingan off. → Task 2 test.
2. **Seal mode started, then nothing.** After 4 s it fizzles once, and single signs work normally again. → Task 2 test.
3. **One sign held for a long time during seal mode** counts as one step, not several. → Task 2 test.
4. **A plate-needing combo without a plate** (Crow Genjutsu or Kamui) gives `needPlate`, ends seal mode, and changes no mode. → Task 2 test.
5. **Meeting mode while the camera fails.** The error panel and Retry must still be visible. → Task 3 manual check.

---

## File Structure

```
src/types.ts                       FrameSign += 'openBoth'; BodyMode += 'amaterasu'; EffectName += 'fireball'|'crows'|'amaterasu'|'kamui'; new events + seal state
src/gestures/classify.ts           two open hands → 'openBoth'
src/gestures/combos.ts             COMBOS table, matchCombo()
src/gestures/machine.ts            toggle-off, seal mode
src/ui/hud.ts                      seal strip, ☰ Jutsu list panel, Meeting mode
src/style.css                      styles for the above
electron/preload.cjs               exposes window.jutsuDesktop.setMeetingAspect(on)
electron/main.cjs                  preload + ipc 'meeting-aspect' → win.setAspectRatio
src/render/shaders/composite.frag.glsl  uSubHide→uHide; Amaterasu flames; Kamui swirl
src/render/stage.ts                new uniforms
src/render/effects/fireball.ts     + fireballPhase(), mouthPoint()
src/render/effects/crows.ts        + crowTimeline(), drawCrowFrames()
src/render/effects/amaterasu.ts
src/render/effects/kamui.ts        + kamuiTimeline()
src/main.ts                        wiring
README.md                          combos table, OBS guide
```

---

### Task 1: Toggle-off and the both-palms sign

**Files:**
- Modify: `src/types.ts`, `src/gestures/classify.ts`, `src/gestures/machine.ts`, `src/main.ts`
- Test: `tests/classify.test.ts`, `tests/machine.test.ts`

**Interfaces:**
- **Types (`src/types.ts`):**
  ```ts
  export type FrameSign = 'none' | 'one' | 'two' | 'three' | 'twoBoth' | 'fist' | 'open' | 'openBoth';
  export type BodyMode = 'none' | 'invisible' | 'clones' | 'amaterasu';
  export type EffectName = 'sharingan' | 'rinnegan' | 'invisible' | 'clones' | 'substitution' | 'cancel' | 'fireball' | 'crows' | 'amaterasu' | 'kamui';
  export type MachineEvent =
    | { type: 'trigger'; effect: EffectName }
    | { type: 'off'; effect: EffectName }            // a toggle was switched off by its own sign
    | { type: 'needPlate' }
    | { type: 'sealStart' }
    | { type: 'sealStep'; steps: FrameSign[] }
    | { type: 'sealFail' };
  export type MachineOutput = { state: ModeState; events: MachineEvent[]; hold: { sign: FrameSign; progress: number };
    seal: { active: boolean; steps: FrameSign[]; remainingMs: number } };
  ```
- **Toggle rule:** when the effect a sign maps to is already the current mode, the machine sets that slot to `'none'` and emits `{type:'off', effect}` instead of `trigger`. Turning off never needs the plate.
- **`openBoth` in Task 1:** recognised by the classifier, but it does nothing in the machine until Task 2. It must not cancel.

- [ ] **Step 1: Write the failing tests.**
  - In `tests/classify.test.ts`: change "two open hands give open" to expect `'openBoth'`. Add "a single open hand is still open".
  - In `tests/machine.test.ts`:
    - "two again after release turns sharingan off": two held 0→500, none to 1600, two held 1633→2200. Expect the events to include `{type:'off', effect:'sharingan'}` and `state.eye === 'none'`.
    - "twoBoth again turns clones off without a plate": clones on (with plate), released, twoBoth held again with `hasPlate=false`. Expect `off clones`, `body === 'none'` and no `needPlate`.
    - "three while sharingan is on switches to rinnegan (no off event)".
    - "openBoth held 1 s does not cancel": Sharingan on, then openBoth held. Expect no `cancel` and the eye still `sharingan`.
- [ ] **Step 2:** Run `npx vitest run`. Expected: the new and changed tests FAIL.
- [ ] **Step 3: Implement.**
  - In `classifyFrame`, both hands `open` → `openBoth`.
  - In `fire()`, the toggle rule.
  - The `seal` field is always `{active:false, steps:[], remainingMs:0}` for now.
  - In `main.ts`, on an `off` event:
    - Smoke at the screen centre, scaled 0.2, plus `sfx.poof()`.
    - The clones/invisibility state already follows `out.state`.
- [ ] **Step 4:** Run `npx vitest run` and `npx tsc --noEmit`. Expected: all pass, and tsc is clean.
- [ ] **Step 5:** Commit: "Toggle effects off with their own sign; recognise both open palms".

### Task 2: Seal mode and combos

**Files:**
- Create: `src/gestures/combos.ts`, `tests/combos.test.ts`
- Modify: `src/gestures/machine.ts`, `tests/machine.test.ts`

**Interfaces:**
- **`combos.ts`:**
  ```ts
  export type Combo = { effect: 'fireball' | 'crows' | 'amaterasu' | 'kamui'; name: string; steps: FrameSign[]; needsPlate: boolean; kind: 'oneShot' | 'toggle' };
  export const COMBOS: Combo[]; // the four from Global Constraints, names 'Fireball', 'Crow Genjutsu', 'Amaterasu', 'Kamui'
  export function matchCombo(steps: FrameSign[]): { status: 'partial' } | { status: 'match'; combo: Combo } | { status: 'fail' };
  ```
- **Machine config additions:** `sealMs: 4000` and `stepHoldMs: 300`.
- **Seal behaviour:**
  - **Starting:** `openBoth` held `holdMs` → `sealStart`, `seal.active` is true, and the steps list is empty.
  - **While active:**
    - Only `one`, `two`, `three` and `fist` count as steps. Any other sign is ignored, and no single-sign effect, fist arming or cancel happens.
    - A step registers after `stepHoldMs` and emits `sealStep`. After that, the same sign is blocked until it is released (the existing release rule).
  - **After each step, `matchCombo`:**
    - `partial`: keep waiting.
    - `match`: apply the combo, end the seal, start the cooldown.
      - A one-shot emits `trigger`. If `needsPlate` and there's no plate, it emits `needPlate` instead.
      - Amaterasu is a toggle into the body slot, so the toggle rule applies.
    - `fail`: emit `sealFail`, end the seal, start the cooldown.
  - **Timeout:** reaching `sealMs` without a match emits `sealFail`.
  - **Output:** `seal.remainingMs` counts down.

- [ ] **Step 1: Write the failing tests.**
  - `tests/combos.test.ts`:
    - `matchCombo([])` → partial.
    - `['fist']` → partial.
    - `['fist','two','three']` → match Fireball.
    - `['fist','one']` → fail.
    - `['one','fist','one']` → match Kamui.
  - `tests/machine.test.ts` (helper `seal(m, t0)` = openBoth held from t0 to t0+500):
    - "fireball combo fires fireball": seal, then fist 300 ms, none 200 ms, two 300 ms, none 200 ms, three 300 ms. Expect `trigger fireball` once and `seal.active` false afterwards.
    - **Review Focus 1:** "combo steps don't toggle an eye mode": Sharingan on first, then seal and the Amaterasu combo (three, two, one). Expect `eye === 'sharingan'` and `body === 'amaterasu'`, with no `off` and no `rinnegan` events.
    - **Review Focus 2:** "seal times out once": seal, then none for 5 s. Expect exactly one `sealFail`. After the cooldown, two held 500 ms → `sharingan`.
    - **Review Focus 3:** "a long-held sign counts once": seal, then fist held for 2 s. Expect the steps to be `['fist']` and no fail before the timeout.
    - **Review Focus 4:** "crow combo without plate asks for plate": with `hasPlate=false`, seal and two, one, fist. Expect `needPlate`, `seal.active` false, and an unchanged state.
    - "wrong step fizzles": seal, then fist, then one → `sealFail`.
    - "amaterasu combo again turns it off": after it's on, after the cooldown, seal and the Amaterasu combo again → `off amaterasu`.
- [ ] **Step 2:** Run `npx vitest run`. Expected: the new tests FAIL.
- [ ] **Step 3:** Implement `combos.ts` and the seal mode in `machine.ts`.
- [ ] **Step 4:** Run `npx vitest run`. Expected: all pass.
- [ ] **Step 5:** Commit: "Seal mode and combo matching".

### Task 3: Seal strip, Jutsu list and Meeting mode

**Files:**
- Create: `electron/preload.cjs`
- Modify: `src/ui/hud.ts`, `src/style.css`, `src/main.ts`, `electron/main.cjs`, `src/env.d.ts`, `README.md`

**Interfaces:**
- **New `Hud` methods:**
  - `setSeal(seal: MachineOutput['seal']): void` shows a top-centre strip: "Seal: ✊ ✌️ _" plus a shrinking time bar, and hides it when not active.
  - `setComboProgress(steps: FrameSign[]): void` highlights the matching steps in the list.
  - `onToggleList(cb)`: the ☰ button opens a side panel listing the single signs (from the Phase 1 table, plus "🙌 both palms: start a seal") and `COMBOS` (name and emoji steps).
  - `setMeetingMode(on: boolean): void` toggles `body.meeting`, which CSS uses to hide `.toolbar, .badge, .toast, .fps, canvas.debug, .list, .seal`. It shows "Meeting mode: press M or Esc to exit" for 2.5 s on entry, outside the hidden set.
  - `onToggleMeeting(cb)`: the 🎥 button.
- **Keys:** `M` toggles Meeting mode and `Esc` exits it. Main listens on `keydown`.
- **Desktop bridge:**
  - The preload exposes `window.jutsuDesktop?.setMeetingAspect(on: boolean)` via `contextBridge` and `ipcRenderer.send('meeting-aspect', on)`.
  - Main handles it with `win.setAspectRatio(on ? 16/9 : 0)`. When turning on, it also resizes the content to 16:9 at the current width.
  - Declare the type in `src/env.d.ts`. In the browser and on Android, `window.jutsuDesktop` is undefined, so the call is skipped.
- **README:**
  - A combos table.
  - A "Use in Zoom / WhatsApp (Windows)" section:
    1. Install OBS Studio.
    2. Add a Window Capture source → `[Jutsu Cam.exe]: Jutsu Cam`.
    3. Right-click the source → Transform → Fit to screen.
    4. Click Start Virtual Camera.
    5. In Zoom or WhatsApp settings, pick "OBS Virtual Camera".
    6. Press 🎥 or M in Jutsu Cam.
  - Notes:
    - Close other apps using the webcam first: Jutsu Cam needs the real camera, and the call app uses OBS's.
    - When Jutsu Cam is closed, the virtual camera is blank, so switch the call back to your real camera.

- [ ] **Step 1:** Implement the HUD pieces and CSS, wire them in `main.ts` (`hud.setSeal(out.seal)` and `hud.setComboProgress(out.seal.steps)` each frame), and add the preload and IPC.
- [ ] **Step 2:** Run `npx tsc --noEmit` and `npx vitest run`. Expected: clean, and all pass.
- [ ] **Step 3: Manual check in the browser pane** (`npm run dev`).
  - ☰ opens and closes a list with 4 combos.
  - M hides the toolbar and badge.
  - **Review Focus 5:** in Meeting mode, the camera-blocked error panel and Retry are still visible.
- [ ] **Step 4:** Manual check in Electron: `npm run electron:dev` with `--remote-debugging-port`. Evaluate `window.jutsuDesktop.setMeetingAspect(true)`, then check that `window.innerWidth / innerHeight` ≈ 1.778.
- [ ] **Step 5:** Commit: "Seal strip, Jutsu list and Meeting mode".

### Task 4: Fireball

**Files:**
- Create: `src/render/effects/fireball.ts`, `src/render/shaders/fire.vert.glsl`, `src/render/shaders/fire.frag.glsl`, `tests/fireball.test.ts`
- Modify: `src/main.ts`, `src/platform.ts`

**Interfaces:**
- **Pure helpers:**
  - `fireballPhase(elapsedMs: number): { emitting: boolean; done: boolean }` — emitting while `< 3000`, done when `>= 3600`.
  - `mouthPoint(face: Pt[]): Pt | null` — the midpoint of landmarks 13 and 14, or null if there are fewer than 478 landmarks.
- **Effect:** `createFireball(stage): { start(tMs: number): void; active(): boolean; update(tMs: number, dtMs: number, mouthPx: {x:number;y:number} | null, facePx: number): void }`
  - `facePx` is the screen distance between landmarks 33 and 263.
  - Additive point sprites. The emit rate scales with `facePx`.
  - Particles move outward from the mouth (radially and slightly up), grow, and shift colour from white-yellow to orange to dark red with fading alpha. Life is 700 ms.
  - Pool size is `maxFireParticles()` (add to `platform.ts`: 200 on Android, 400 otherwise).
- **Wiring:**
  - Face tracking also runs while `fireball.active()`.
  - On the trigger: `sfx.whoosh()`, then a sustained roar. Add `sfx.roar(durationMs)`: low-passed noise with slow amplitude flutter.

- [ ] **Step 1:** Tests:
  - `fireballPhase(0)` → emitting.
  - `fireballPhase(2999)` → emitting.
  - `fireballPhase(3000)` → not emitting, not done.
  - `fireballPhase(3600)` → done.
  - `mouthPoint` of a 478-point array where point 13 is (0.4, 0.6) and point 14 is (0.4, 0.7) → (0.4, 0.65).
  - `mouthPoint([])` → null.
- [ ] **Step 2:** Run `npx vitest run tests/fireball.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement and wire it.
- [ ] **Step 4:** Run `npx vitest run` and `tsc`. Expected: pass.
- [ ] **Step 5:** Visual check in the browser harness: fake face points, start, then render at about 800 ms. Expect a fire cone from the mouth point.
- [ ] **Step 6:** Commit: "Fireball jutsu".

### Task 5: Crow Genjutsu

**Files:**
- Create: `src/render/effects/crows.ts`, `tests/crows.test.ts`
- Modify: `src/main.ts`, `src/render/shaders/composite.frag.glsl`, `src/render/stage.ts`, `src/render/effects/substitution.ts`, `src/platform.ts`

**Interfaces:**
- **Rename:** the composite uniform `uSubHide` becomes `uHide`. Update `substitution.ts` to match.
- **Pure helper:** `crowTimeline(elapsedMs: number): { phase: 'burst' | 'gone' | 'return' | 'done'; hide: number }`
  - `burst`: 0 to <1000 ms. `hide` ramps 0 → 1 over 0–300 ms.
  - `gone`: 1000 to <2000 ms. `hide` is 1.
  - `return`: 2000 to <3500 ms. `hide` is 1 until 3200 ms, then ramps 1 → 0 by 3500.
  - `done`: 3500 ms and later. `hide` is 0.
- **Sprites:** `drawCrowFrames(): THREE.CanvasTexture[]` — two canvas frames (wings up and wings down) of a black crow silhouette with a beak, drawn in code.
- **Effect:** `createCrows(stage, smoke): { start(bbox: BBox, tMs: number): void; active(): boolean; cancel(): void; update(tMs: number): void }`
  - `maxCrows()` sprites (add to `platform.ts`: 30 on Android, 60 otherwise).
  - Each crow starts at a random point inside the bounding box. In `burst` it flies outward along a random direction with slight upward drift, flapping by swapping frames about every 120 ms. It is facing its direction of travel (sprite scale.x sign), with size 3–6% of the screen height.
  - In `gone` the crows are off-screen or circling at the edges.
  - In `return` they fly back to their start points and shrink. A small smoke puff at the bbox centre at 3200 ms.
  - The effect writes `uHide`.
- **Wiring:**
  - Same as substitution: on `trigger crows`, get a fresh mask, take the `maskBBox`, and start (smoke only if no bbox).
  - Body modes pause while it is active. `cameraChanged()` also cancels the crows.
  - Sound: a short flutter burst. Add `sfx.flutter()`: noise bursts amplitude-modulated at about 18 Hz, 0.6 s.

- [ ] **Step 1:** Tests:
  - `crowTimeline(0)` → `{phase:'burst', hide:0}`.
  - `crowTimeline(300).hide` → 1.
  - `crowTimeline(1500)` → `{phase:'gone', hide:1}`.
  - `crowTimeline(3350).hide` is between 0 and 1.
  - `crowTimeline(3500)` → `{phase:'done', hide:0}`.
- [ ] **Step 2:** Run `npx vitest run tests/crows.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement, rename the uniform, and wire it.
- [ ] **Step 4:** Run `npx vitest run` and `tsc`. Expected: pass.
- [ ] **Step 5:** Visual check in the browser harness (plate, synthetic person and mask): at about 600 ms, crows are scattering and the person is hidden. At about 3300 ms, the crows have converged.
- [ ] **Step 6:** Commit: "Crow Genjutsu".

### Task 6: Amaterasu

**Files:**
- Create: `src/render/effects/amaterasu.ts`
- Modify: `src/render/shaders/composite.frag.glsl`, `src/render/stage.ts`, `src/main.ts`

**Interfaces:**
- **Effect:** `createAmaterasu(stage): { setActive(on: boolean): void; update(tMs: number): void; active(): boolean }`
  - It fades uniform `uAmaterasu` from 0 to 1 over 400 ms, mirroring `createInvisibility`.
- **Shader:**
  - Flames rise above the mask edge: for a pixel outside the user, sample the mask a short, noise-wobbled distance *below* it (towards +y in top-down uv). If the user is there, the pixel is inside a flame tongue.
  - Flame height is about 6% of the frame, and the tongues are shaped by scrolling value noise on uTime.
  - Colour is near-black (`#0a0508`) at the outer flame, with a thin dark-crimson (`#5a0010`) core near the edge. It is blended normally (not additive), so the flames read as black fire.
- **Wiring:**
  - Active when `body === 'amaterasu'` and the segmenter is loaded, and no one-shot is playing. Segmentation runs while it is on.
  - Sound: `sfx.roar(1200)` on start.

- [ ] **Step 1:** There is no pure logic to unit-test here; the toggle is already covered by Task 2's test. Implement and wire it.
- [ ] **Step 2:** Run `npx vitest run` and `tsc`. Expected: pass.
- [ ] **Step 3:** Visual check in the browser harness (synthetic person and mask, `uAmaterasu` = 1, two renders 300 ms apart). Expect black flames along the top and sides of the silhouette that change between the renders.
- [ ] **Step 4:** Commit: "Amaterasu".

### Task 7: Kamui

**Files:**
- Create: `src/render/effects/kamui.ts`, `tests/kamui.test.ts`
- Modify: `src/render/shaders/composite.frag.glsl`, `src/render/stage.ts`, `src/main.ts`

**Interfaces:**
- **Pure helper:** `kamuiTimeline(elapsedMs: number): { twist: number; hide: number; done: boolean }`
  - 0–1200 ms: `twist` eases in 0 → 1 (ease-in cubic). `hide` is 0 until 900 ms, then ramps to 1 by 1200.
  - 1200 to <1800 ms: `twist` 0, `hide` 1.
  - 1800 to <3000 ms: `twist` eases 1 → 0 (ease-out). `hide` is 1 → 0 over 1800–2100.
  - 3000 ms and later: `done`, with twist and hide both 0.
- **Effect:** `createKamui(stage): { start(bbox: BBox, tMs: number): void; active(): boolean; cancel(): void; update(tMs: number): void }`
  - It sets the uniforms `uKamui` (twist), `uKamuiCenter` (vec2, top-down video uv of the bbox centre) and `uKamuiRadius` (0.6 × max(bbox w, h) in video uv). It writes `uHide` for the hide value.
- **Shader:**
  - Inside the radius, the user's pixels (live video × mask) are sampled at coordinates rotated by `twist * 10.0 * (1 - r/R)^2` and pulled towards the centre by a factor of `1 + 3*twist`, over the background plate.
  - A faint dark ring outlines the vortex while `twist > 0`.
- **Wiring:**
  - Same as crows: fresh bbox on trigger, body modes pause, and `cameraChanged()` cancels it.
  - Sound: `sfx.whoosh()` at the start and again at 1800 ms.

- [ ] **Step 1:** Tests:
  - `kamuiTimeline(0)` → `{twist:0, hide:0, done:false}`.
  - `kamuiTimeline(1200).hide` → 1.
  - `kamuiTimeline(1500)` → `{twist:0, hide:1, done:false}`.
  - `kamuiTimeline(2000).twist` is between 0 and 1.
  - `kamuiTimeline(3000).done` → true.
- [ ] **Step 2:** Run `npx vitest run tests/kamui.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement and wire it.
- [ ] **Step 4:** Run `npx vitest run` and `tsc`. Expected: pass.
- [ ] **Step 5:** Visual check in the browser harness: at about 800 ms the figure is visibly twisted toward its centre. At about 1500 ms it's gone and the plate shows.
- [ ] **Step 6:** Commit: "Kamui".

### Task 8: Rebuild and docs pass

**Files:**
- Modify: `README.md`

- [ ] **Step 1:** README: make sure the signs table includes toggling and 🙌, and the combos table matches `COMBOS`.
- [ ] **Step 2:** Run `npm run dist:win`. Expected: both `.exe` files are built, with no `node_modules` in the asar.
- [ ] **Step 3:** Run `npx vitest run`. Expected: all pass.
- [ ] **Step 4:** Commit: "Phase 2 docs".

---

## Amendment (during execution): original names

The spec's §9 renames the effects. In Tasks 4–8, read:
- `crows` / `createCrows` / `crowTimeline` / `drawCrowFrames` / `maxCrows` / `sfx.flutter` → `ravens` / `createRavens` / `ravenTimeline` / `drawRavenFrames` / `maxRavens` / `sfx.flutter`
- `amaterasu` / `createAmaterasu` / `uAmaterasu` → `shadowFlame` / `createShadowFlame` / `uShadowFlame`. Colours: violet-indigo outer flame (`#2a0a4a`) with a hot magenta core (`#ff3cac`), normal blending.
- `kamui` / `createKamui` / `kamuiTimeline` / `uKamui*` → `vortex` / `createVortex` / `vortexTimeline` / `uVortex*`. Add a teal rim (`#3ff2d0`) to the ring.
- Fireball keeps the `fireball` id; its display name is Fire Breath.
