# Jutsu Cam: Design

Date: 2026-12-17
Status: awaiting approval

## 1. Intent and why

A just-for-fun camera app. The user makes simple hand signs in front of the
camera, and live ninja-anime effects play on their face and body: Sharingan
and Rinnegan eyes, substitution, shadow clones and invisibility. It runs as a
**Windows .exe** and an **Android app**, built from one shared codebase. The
code is **public on GitHub** so friends can download the apps from a Releases
page. It is a non-commercial fan project and uses no money.

## 2. Goals, non-goals and anti-goals

**Goals (Phase 1)**
- These five effects work live, plus a cancel sign:
  - Sharingan
  - Rinnegan
  - Substitution
  - Shadow Clones
  - Invisibility
- The same app runs as a Windows installer/portable `.exe` and an Android `.apk`.
- Pushing a version tag builds both automatically and attaches them to a GitHub Release.
- Everything is free: tools, libraries, hosting and CI.
- Everything runs on the device and works offline. No video leaves the device.

**Phase 2 (designed later, not in this build)**
- Fireball, Rasengan, Chidori and a chakra aura
- Sign combos
- Recording a clip

**Non-goals**
- Real hand seals such as Tiger and Ram. They need custom model training, which is deferred.
- iOS, macOS, the Play Store and code signing for Windows.
- Accounts, a backend and analytics.

**Anti-goals (a failure even if it technically works)**
- Effects that flicker on and off, or trigger by accident while the user talks with their hands.
- Lag bad enough that the effects visibly trail the user. Target: at least 24 fps on a mid-range Android phone and at least 30 fps on a laptop.
- Using art or audio ripped from the anime. All art is drawn procedurally or made by us, and all audio is CC0.

## 3. Constraints

- **Free and open source only:**
  - Node.js, TypeScript, Vite and Vitest
  - MediaPipe Tasks Vision and Three.js
  - Electron and electron-builder
  - Capacitor and Android Studio
  - GitHub Actions
- **Code license:** MIT. The README states it is an unofficial, non-commercial fan project.
- **The Windows .exe is unsigned.** The README explains the SmartScreen warning: *More info → Run anyway*.
- **The APK is sideloaded.** The README explains how to allow installs from unknown sources.

## 4. Approaches considered

| Approach | Trade-off | Decision |
|---|---|---|
| **A. Web core + Electron (Windows) + Capacitor (Android)** | Bundles the Chromium engine, so it behaves exactly like testing in Chrome, and camera support is mature on both platforms. Only needs Node.js and Android Studio. Large `.exe` (~100 MB). | **Chosen by the user** |
| B. Web core + Tauri for both | Tiny `.exe` (~5–10 MB). Needs a Rust toolchain and VS Build Tools, and Android camera support in Tauri mobile is less mature. | Rejected: more setup, and more risk on Android |
| C. Flutter native | MediaPipe and the GPU effects don't carry over well, so it means a rewrite. | Rejected |

## 5. What the user decided

- It is for fun, so the real Sharingan and Rinnegan names and looks are used, with all art drawn by us.
- Windows `.exe` plus Android app, built with Electron and Capacitor.
- Public code, with builds downloadable from GitHub Releases.
- The Phase 1 sign table below. It was played back to the user; the single-finger invisibility sign was my change, and they did not object.

## 6. Signs and effects (Phase 1)

A sign must be **held for about 500 ms** to trigger. The HUD shows a ring that
fills while the sign is held.

| Sign | Effect | Kind |
|---|---|---|
| ✌️ 2 fingers (index + middle), one hand | **Sharingan:** red iris, black ring, three tomoe that spin in and then rotate slowly | Eye mode (stays on) |
| 🤟 3 fingers (index + middle + ring), one hand | **Rinnegan:** pale purple iris with concentric dark rings | Eye mode (stays on) |
| ☝️ 1 finger (index) | **Invisibility:** the body is replaced by the empty-room background plus a refraction shimmer along the outline | Body mode (stays on) |
| ✌️ 2 fingers on **both** hands at once | **Shadow Clones:** 2 clones (4 on a laptop) appear in smoke puffs, offset to the left and right, each shown a few frames behind the user | Body mode (stays on) |
| ✊ fist held, then 🖐 open palm within 1 s | **Substitution:** a smoke puff, a log appears where the user was, then the user reappears offset to one side and slides back | One-shot (~2.5 s) |
| 🖐 open palm on its own (not right after a fist) | **Cancel:** clears all active modes, with a small smoke puff | Control |

**Rules**
- **Eye modes:** at most one is on at a time. A new eye sign replaces the current one.
- **Body modes:** at most one is on at a time. They can combine with an eye mode; for example, clones also have Sharingan eyes.
- **Clones take priority over Sharingan:** two hands each showing two fingers means clones, never Sharingan.
- **Invisibility and clones need a background plate**, an image of the empty room. On first use the app asks the user to tap **Capture room** and step out of frame for a 3 s countdown. The plate is kept in memory for the session, and the user can capture it again at any time.
- **Debounce:** after any trigger, there is a 1 s cooldown before a new sign is accepted.

## 7. Architecture

```
src/
  main.ts                 app start-up, main loop
  camera/                 getUserMedia, front/back switch, mirroring
  tracking/
    hands.ts              MediaPipe HandLandmarker (runs every frame)
    face.ts               MediaPipe FaceLandmarker with iris points (only while an eye mode is on)
    segment.ts            MediaPipe ImageSegmenter, selfie model (only while a body mode or substitution is on)
  gestures/
    classify.ts           landmarks → finger states → sign (pure functions, unit-tested)
    machine.ts            hold timer, fist→open sequence, cooldown, mode state (pure, unit-tested)
  render/
    stage.ts              Three.js renderer, full-screen video quad
    effects/              sharingan.ts, rinnegan.ts, invisibility.ts, clones.ts, substitution.ts, smoke.ts
    shaders/              GLSL
  ui/                     HUD (current sign + hold ring), Capture room, settings (camera, sound, debug overlay)
  audio/                  Web Audio playback of CC0 sounds
public/
  models/                 .task model files, bundled for offline use
  wasm/                   MediaPipe WASM files copied from node_modules at build time
  assets/                 log.png, smoke textures and sounds (made by us or CC0)
electron/main.ts          Windows wrapper
android/                  Capacitor-generated project
.github/workflows/release.yml
```

**Rendering**
- One Three.js scene draws the camera video as a full-screen textured quad, mirrored for the front camera.
- Effects are added as overlay meshes and shader passes on top.

**Eye effects**
- Iris centre and radius come from the Face Landmarker iris landmarks (468–477).
- Each eye's effect is a quad with a procedural shader, so no image files are needed. It is clipped to the eye-opening shape (from the eyelid contour landmarks), so blinking hides it naturally.
- Iris position is smoothed over frames with a low-pass filter to remove jitter.

**Body effects**
- The segmentation mask is uploaded as a texture.
- **Invisibility shader:** where the mask covers the user, it shows the background plate, sampled with a time-varying UV distortion, plus a bright shimmer along the mask edge.
- **Clones:** the last ~12 video frames and their masks are kept in a ring buffer. Each clone is that frame's cut-out of the user, taken from a different delay, then shifted and slightly scaled down. Clones are drawn behind the live user.

**Substitution**
- Show the plate over the user, the smoke burst and the log sprite at the centre of the mask's bounding box.
- After about 1 s, draw the live cut-out of the user shifted about 25% of the frame width with the plate behind, then ease the cut-out back to its true position.

**Performance**
- Hand tracking runs on every video frame. The face and segmentation models only run when needed.
- The GPU delegate is used, with a CPU fallback.
- On Android, the segmentation input is reduced to 256 px and clones are capped at 2.

## 8. Packaging and release

**Windows (Electron)**
- Settings: `contextIsolation: true` and `nodeIntegration: false`.
- `session.setPermissionRequestHandler` grants only `media` (camera).
- The built files are loaded through a custom `app://` protocol registered as standard and secure, because `file://` breaks WASM and model fetching.
- `electron-builder` targets an NSIS installer and a portable `.exe`.

**Android (Capacitor)**
- `npx cap sync` copies the built web app.
- The manifest declares `CAMERA`. Capacitor's WebChromeClient passes the camera permission to the WebView.
- Orientation is unlocked.
- The release APK is signed with a keystore generated once, stored as a base64 GitHub secret, so updates install over earlier versions.

**CI (GitHub Actions)**
- Pushing a tag `v*` runs two jobs:
  - `windows-latest` runs `vite build` then `electron-builder`, producing the `.exe` files.
  - `ubuntu-latest` sets up Java 21, runs `vite build`, `cap sync` and `./gradlew assembleRelease`, producing the `.apk`.
- Both upload their files to the GitHub Release.

**Local development**
- `npm run dev` serves the app in Chrome on localhost.
- `npm run dev:phone` serves it over HTTPS using `@vitejs/plugin-basic-ssl`, for testing on a phone on the same Wi-Fi.
- `npm run electron:dev` runs the Windows wrapper.
- `npx cap run android` runs it on a USB-connected phone.

## 9. Testing

- **Unit tests (Vitest):**
  - The finger-state classifier, using recorded landmark fixtures for each sign, including borderline cases such as a half-bent finger or the thumb tucked in.
  - The gesture state machine: hold timing, fist→open within or outside 1 s, the cooldown, clones beating Sharingan, and cancel.
- **Debug overlay:** a toggle that draws the landmarks and the mask.
- **Manual checklist:** each effect on a laptop webcam and on an Android phone, under normal room lighting.

## 10. Done means (Phase 1)

All five effects and cancel trigger reliably with no flicker on both the
Windows `.exe` and the Android `.apk`. Both files are downloaded from a GitHub
Release built by CI, and the README covers installing both.

## 11. Calls made by Claude (open to change)

- The app is named **Jutsu Cam**.
- The cancel and substitution signs are told apart by the fist→open sequence (§6).
- The 500 ms hold, 1 s cooldown, 2 clones on phone and 4 on laptop, and ~12-frame clone delay. These are tuning values to adjust during the build.
- The background plate is captured manually with a countdown, not automatically.
- The signed release keystore is stored as a CI secret.

## 12. Left to the builder

- The exact shader looks and tuning: smoke, shimmer, tomoe shape.
- Finger-extension thresholds.
- Lighting and resolution fallbacks.
- The visual details of the HUD.
