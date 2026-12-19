# Jutsu Cam Phase 3A Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fire every jutsu with one sign. Let users record their own signs. Make the eye sign climb through four stages, with Moon Eyes and a palm-over-eyes off. Make Swap stay until it's turned off.

**Architecture:** A per-frame **resolver** turns tracked hands into one `Action`, checked in this order:
1. palm over eyes
2. a recorded sign (nearest-neighbour on normalised hand points)
3. the default rule-based sign

The **machine** handles holds, toggles and slots by `Action`. It no longer sees raw signs, and the seal code goes away. The eye shaders gain three stages; Swap becomes a body-slot mode.

**Tech Stack:** Vite 8 + TypeScript, Vitest, three.js, MediaPipe tasks-vision (unchanged).

**Spec:** `docs/superpowers/specs/2026-12-19-jutsu-cam-phase3a-design.md`

## Global Constraints

- No new dependencies. Free stack only.
- Hold 500 ms, cooldown 1000 ms, grace 150 ms, and a sign blocked until released: all unchanged.
- Eye cycle: 1 Ember → 2 Crimson Bloom → 3 Eclipse → 4 Storm → 1. 🤟 toggles Moon Eyes.
- Default signs: ✌️ eyes, 🤟 moon, ☝️ invisible, ✌️✌️ clones, ✊ swap, 🤙 shadowFlame, 🤘 fireball, 👍 ravens, 👌 vortex, 🖐 cancel.
- Recorded signs are stored in `localStorage` key `jutsuCam.customSigns` as `{ version: 1, signs: { [action]: { hands: 1|2, samples: number[][] } } }`, with at most 40 samples per sign.
- Match threshold starts at 0.35 (mean point distance in palm-size units).
- Original eye designs only: no tomoe, no concentric-ripple purple eye, no anime names.
- Electron, Meeting mode and Android: unchanged.

## Review Focus

1. **An open palm over the face while eyes are on.** It must turn the eyes off, never cancel everything. The check runs before 🖐, using the last eye positions from the past second.
2. **A recording with no hands, or only a few frames.** It must say "No hand seen — try again" and save nothing (fewer than 10 frames counts as nothing).
3. **Corrupt or old `localStorage` data.** The app must start with the defaults, not crash.
4. **Raven Scatter or Vortex Step while Swap is on.** Swap ends at once, so there's never a crate together with the ravens or the swirl.
5. **A one-handed recorded sign while the other hand shows ✌️.** The recorded sign is matched on the hand that fits it, so a stray second hand doesn't block it.

Each of these has a test in the task that owns the code (marked RF1–RF5).

---

### Task 1: New hand shapes

**Files:**
- Modify: `src/types.ts`, `src/gestures/classify.ts`, `tests/fixtures/hands.ts`
- Test: `tests/classify.test.ts`

**Interfaces:**
- Produces:
  - `HandSign = 'none'|'one'|'two'|'three'|'fist'|'open'|'rock'|'call'|'thumbUp'|'ok'|'other'`
  - `FrameSign = 'none'|'one'|'two'|'three'|'twoBoth'|'fist'|'open'|'rock'|'call'|'thumbUp'|'ok'`
  - `classifyHand(h): HandSign` and `classifyFrame(hands): FrameSign`
  - `classifySealStep` and `openBoth` are removed.
  - The fixture `makeHand(flags)` gains `thumbUp?: boolean` (fist with the thumb tip highest) and `ok?: boolean` (thumb tip touching the index tip; middle, ring and pinky out).

- [ ] **Step 1: Write the failing tests**
  - `rock`: index + pinky → `'rock'`, with or without the thumb.
  - `call`: thumb + pinky → `'call'`.
  - `thumbUp`: `makeHand({thumbUp:true})` → `'thumbUp'`. A sideways thumb (`{thumb:true}`) is still `'fist'`.
  - `ok`: `makeHand({ok:true})` → `'ok'`.
  - Two open hands → `'open'`. Hands that disagree → `'none'`, as today.
  - Delete the `classifySealStep` tests.
- [ ] **Step 2:** Run `npx vitest run tests/classify.test.ts`. Expect FAIL.
- [ ] **Step 3: Implement.**
  - Check `ok` first: thumb tip to index tip < 0.35 × palm size (wrist → point 9), with middle, ring and pinky extended.
  - `thumbUp`: four fingers curled, thumb extended, and the thumb tip's y below every other point's y by > 0.3 × palm size.
  - `rock` and `call` come from the pinky branch.
- [ ] **Step 4:** Run the tests. Expect PASS. (`tsc` will fail in the machine and main until Task 4; that's fine.)
- [ ] **Step 5:** Commit: "Add rock, call, thumb-up and OK hand signs".

### Task 2: Recorded-sign model

**Files:**
- Create: `src/gestures/signModel.ts`
- Test: `tests/signModel.test.ts`

**Interfaces:**
- Consumes: `HandInput` and `Action` (`Action` is declared here and re-exported from `types.ts`):
  ```ts
  type Action = 'eyes'|'moon'|'eyesOff'|'invisible'|'clones'|'swap'|'shadowFlame'|'fireball'|'ravens'|'vortex'|'cancel';
  ```
- Produces:
  - `handFeatures(hands: HandInput[]): number[] | null`: 1 hand → 42 numbers; 2 hands → 86 (both hands ordered by wrist x, plus the wrist-to-wrist vector). Each point is relative to its wrist and divided by palm size. `null` with no hands.
  - `featureDistance(a, b): number`: the mean point distance; `Infinity` when the lengths differ.
  - `type SignStore = { version: 1; signs: Partial<Record<Action, { hands: 1|2; samples: number[][] }>> }`
  - `loadStore(raw: string|null): SignStore`: anything invalid gives an empty store.
  - `matchSign(store, hands, threshold = 0.35): { action: Action; distance: number } | null`: tries the full frame, then each hand alone (RF5). Nearest wins.
  - `buildRecording(frames: HandInput[][]): { hands: 1|2; samples: number[][] } | null`: the majority hand count, down-sampled evenly to ≤ 40. `null` when fewer than 10 frames have hands.
  - `conflictWith(store, rec, defaultOf: (hands: HandInput[]) => Action | null, frames): Action | null`: the action most of the frames already resolve to, if any.
  - `MATCH_THRESHOLD = 0.35`

- [ ] **Step 1: Write the failing tests**
  - The same hand shifted and scaled gives distance ≈ 0.
  - `two` vs `fist` gives a distance > 0.35. `two` vs a slightly jittered `two` (±0.005) gives < 0.35.
  - `matchSign` returns the recorded action for a jittered copy, and null for a different shape.
  - RF5: a recorded one-handed `rock` matches with a `two` hand next to it.
  - `buildRecording` with 5 frames → null (RF2). With 100 frames → 40 samples.
  - `loadStore('{bad')`, `loadStore('{"version":9}')` and `loadStore(null)` → empty store (RF3).
  - `conflictWith` reports `'fireball'` when the default-resolver mock returns `'fireball'` for most frames.
- [ ] **Step 2:** Run `npx vitest run tests/signModel.test.ts`. Expect FAIL.
- [ ] **Step 3:** Implement as specified. If the threshold tests disagree with 0.35, tune the threshold and update the constraint line.
- [ ] **Step 4:** Run the tests. Expect PASS.
- [ ] **Step 5:** Commit: "Recorded-sign model: features, matching, storage".

### Task 3: Resolver (palm over eyes, then recorded, then default)

**Files:**
- Create: `src/gestures/resolve.ts`
- Test: `tests/resolve.test.ts`

**Interfaces:**
- Consumes: `classifyFrame` (Task 1); `matchSign`, `SignStore` and `Action` (Task 2).
- Produces:
  - `DEFAULT_SIGNS: Record<Exclude<FrameSign,'none'>, Action>` = two→eyes, three→moon, one→invisible, twoBoth→clones, fist→swap, call→shadowFlame, rock→fireball, thumbUp→ravens, ok→vortex, open→cancel.
  - `ACTION_INFO: Record<Action, { name: string; emoji: string; plate: boolean }>`, for example `eyes: {name:'Eyes', emoji:'✌️', plate:false}` and `eyesOff: {name:'Eyes off', emoji:'🙈', plate:false}`.
  - `coversEyes(hands: HandInput[], eyes: {centers: Pt[]; width: number} | null): boolean`: palm centre = mean of points 0, 5, 9, 13, 17; true when it's within `width` of either centre.
  - `defaultAction(hands): Action | null`
  - `resolveAction(hands, store, eyesOn: boolean, eyes): Action | null`, in the spec's order. A default whose action has a recorded sign returns null.

- [ ] **Step 1: Write the failing tests**
  - An open palm at an eye centre with `eyesOn` → `'eyesOff'`. The same with `eyesOn=false` → `'cancel'`. A palm far from the eyes → `'cancel'` (RF1).
  - Default ✌️ → `'eyes'`.
  - With a recorded `fireball` sign shaped like ✌️, ✌️ → `'fireball'`.
  - With a recorded `eyes` sign (a rock shape), a plain ✌️ → null.
- [ ] **Step 2:** Run `npx vitest run tests/resolve.test.ts`. Expect FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the tests. Expect PASS.
- [ ] **Step 5:** Commit: "Resolve hands to a jutsu action".

### Task 4: Machine rewrite (actions, eye stages, Swap slot, seals removed)

**Files:**
- Modify: `src/gestures/machine.ts`, `src/types.ts`
- Delete: `src/gestures/combos.ts`, `tests/combos.test.ts`
- Test: `tests/machine.test.ts` (rewritten)

**Interfaces:**
- Consumes: `Action` (Task 2).
- Produces:
  - `EyeMode = 'none'|1|2|3|4|'moon'`
  - `BodyMode = 'none'|'invisible'|'clones'|'swap'|'shadowFlame'`
  - `EffectName = Action` (minus `eyesOff`)
  - `MachineEvent = {type:'trigger'; effect: EffectName} | {type:'off'; effect: EffectName|'eyes'} | {type:'needPlate'} | {type:'eyeStage'; stage: 1|2|3|4}`
  - `MachineOutput = { state; events; hold: { action: Action|null; progress } }`
  - `createMachine(cfg).step(action: Action|null, t, hasPlate)`, plus `reset()` and `cancelBody()`.
  - `MachineConfig` loses `fistOpenWindowMs`, `sealMs` and `stepHoldMs`.

- [ ] **Step 1: Write the failing tests.** Keep the hold, grace, cooldown, release-block and plate tests, switched from signs to actions. Add:
  - `eyes` ×5 (released between holds) → eye 1, 2, 3, 4, 1, each with an `eyeStage` event.
  - `moon` while at stage 2 → `'moon'`; `moon` again → `'none'` with an `off` event; `eyes` from moon → 1.
  - `eyesOff` → eye `'none'` + `{type:'off',effect:'eyes'}`. `eyesOff` with no eye mode does nothing.
  - `swap` → body `'swap'`; `swap` again → `'none'` + off. `swap` without a plate → `needPlate`.
  - `ravens` while swap is on → body `'none'` and a trigger for ravens (RF4).
  - `cancel` clears both slots.
- [ ] **Step 2:** Run `npx vitest run tests/machine.test.ts`. Expect FAIL.
- [ ] **Step 3:** Implement. Remove all seal and fist-arm code. Plate actions: invisible, clones, swap, ravens, vortex.
- [ ] **Step 4:** Run the tests. Expect PASS.
- [ ] **Step 5:** Commit: "Machine: single-sign actions, eye stages, lasting swap slot".

### Task 5: Eye stages, Moon Eyes and veins

**Files:**
- Create: `src/render/shaders/crimson.frag.glsl`, `src/render/shaders/eclipse.frag.glsl`, `src/render/shaders/moon.frag.glsl`, `src/render/shaders/veins.frag.glsl`
- Modify: `src/render/effects/eyes.ts`

**Interfaces:**
- Consumes: `EyeMode` (Task 4).
- Produces: `createEyes(stage).update(mode: EyeMode, eyes: Eyes|null, tMs)`, as before.
  - A mode change replays the intro. The flash ring is drawn in the iris shaders while `uIntro < 1`.
  - Moon also shows a veins quad (2.6 × the iris size, not stencil-clipped, additive, alpha ≤ 0.35) on each eye.

- [ ] **Step 1:** Write the shaders. They use the same uniforms as `ember.frag.glsl`.
  - **Crimson:** a deep red iris, a four-petal rose curve `cos(2a)` turning at 0.4 rad/s, and a dark round pupil.
  - **Eclipse:** a black iris, a red eight-point blade ring (`pow(abs(cos(4a - spin)), 8)` between r 0.35 and 0.8) spinning at 1.2 rad/s, and an orange glowing rim.
  - **Moon:** a lilac-white iris, faint radial streaks, no pupil, and a soft glow.
  - **Veins:** a value-noise branching network, faded by `smoothstep` from the eye centre outward.
- [ ] **Step 2:** Map modes 1→ember, 2→crimson, 3→eclipse, 4→storm, moon→moon in `eyes.ts`.
- [ ] **Step 3: Verify.** Run `npx tsc --noEmit` and expect it clean. Then use a temporary harness page that renders each mode on a still face fixture, screenshot each, check that all five are visible and distinct, and delete the harness.
- [ ] **Step 4:** Commit: "Eye stages: Crimson Bloom, Eclipse, Moon Eyes with veins".

### Task 6: Lasting Swap

**Files:**
- Modify: `src/render/effects/substitution.ts`, `src/render/effects/substitutionPhase.ts`
- Test: `tests/substitution.test.ts`

**Interfaces:**
- Produces:
  - `substitutionPhase(sinceEndMs: number | null): { phase: 'decoy'|'return'|'done'; offsetX }`: `null` → decoy forever; ≥ 0 → return over 1500 ms, then done.
  - `createSubstitution`: `start(bbox, side, t)`, `end(t)` (begins the return), `cancel()` (instant), `active()`.

- [ ] **Step 1: Write the failing tests:** decoy at null; return with offset 0.25 at 0, about 0 at 1499; done at 1500.
- [ ] **Step 2:** Run `npx vitest run tests/substitution.test.ts`. Expect FAIL.
- [ ] **Step 3:** Implement. The crate stays fully visible while in decoy and fades over the first 300 ms of the return.
- [ ] **Step 4:** Run the tests. Expect PASS.
- [ ] **Step 5:** Commit: "Swap stays until turned off".

### Task 7: Wiring, the ☰ list with Record, tutorial, README

**Files:**
- Modify: `src/main.ts`, `src/ui/hud.ts`, `src/style.css`, `src/ui/tutorialSteps.ts`, `tests/tutorial.test.ts`, `README.md`
- Create: `src/ui/recorder.ts` (a pure recording state machine)
- Test: `tests/recorder.test.ts`

**Interfaces:**
- Consumes: everything above.
- Produces:
  - `createRecorder()` with:
    - `start(action, t)`
    - `step(hands, t): { phase: 'countdown'|'recording'|'done'|'failed'|'idle'; countdown?: number; progress?: number; frames?: HandInput[][] }` (3 s countdown, then 3 s of collecting)
    - `cancel()`
  - HUD:
    - `setSign(action: Action|null, progress)`
    - `renderSigns(store, onRecord, onReset, onResetAll)`
    - `setRecording(text: string|null, progress?: number)`
    - `askConflict(name): Promise<boolean>`
    - The seal strip, `setSeal`, `setComboProgress` and `flashSealMiss` are removed.

- [ ] **Step 1: Write the failing tests**
  - Recorder phases: countdown 3, 2, 1, then recording progress 0 → 1, then done with frames; failed when no hands.
  - Tutorial:
    1. Welcome (button)
    2. `trigger eyes`
    3. `eyeStage 2`
    4. `off eyes`
    5. `trigger fireball`
    6. Done (button)
- [ ] **Step 2:** Run `npx vitest run tests/recorder.test.ts tests/tutorial.test.ts`. Expect FAIL.
- [ ] **Step 3: Implement the recorder and tutorial steps.** In `main.ts`:
  - Each frame: `resolveAction(hands, store, eye !== 'none', lastEyes)`, then the machine. While recording, the machine gets null.
  - Keep `lastEyes` (centres plus eye width in normalised units) for 1000 ms after the face is lost.
  - Face tracking runs while an eye mode is on or Fire Breath is active.
  - Swap visuals follow body-slot changes: entering swap → `startAtUser` (if no user is found: puff + `machine.cancelBody()`); leaving swap → `end(t)`, or `cancel()` when a ravens or vortex trigger arrives in the same frame.
  - `eyeStage` → shimmer.
  - Save the store to `localStorage` after Record or Reset.
- [ ] **Step 4: Update the ☰ list.** One row per action (except `eyesOff`, shown as fixed text "🙈 Palm over eyes: eyes off"), each with Record and, when recorded, Reset; Reset all at the bottom. Update the README: signs table, "Record your own signs", seals removed, tutorial steps.
- [ ] **Step 5:** Run `npx vitest run && npx tsc --noEmit && npm run build`. Expect all to pass and the build to succeed.
- [ ] **Step 6:** Check the browser pane (the camera is blocked there): the ☰ list shows rows and Record buttons; Record shows the countdown text; the tutorial shows 6 steps; a phone-width viewport fits.
- [ ] **Step 7:** Commit: "Signs list with recording, tutorial and README for one-sign jutsu".

### Task 8: Final review

- [ ] A fresh reviewer (most capable model) reviews the whole branch since the design commit against the spec and the Review Focus. Fix the Important findings test-first.
- [ ] Run `npm run dist:win` to rebuild the Windows app. Commit.
