# SDD ledger — plan: docs/superpowers/plans/2026-12-17-jutsu-cam.md
Setup: Ruling: workspace/task-start scripts mangle Windows paths (anaconda bash) — ledger kept by hand at .superpowers/sdd/2026-12-17-jutsu-cam/progress.md; npm run from PowerShell (bash npm shim broken) — cost if wrong: none, bookkeeping only
Pre-flight: T2 types→T3,T4 consistent; T4 Stage/plate.has→T5-8 consistent; T6 maskBBox→T8 consistent; T4 platform.ts→T10 consistent. No conflicts.
Task 1: complete (commit badb4e3, tests: npm test → 1/1 pass; npm run build → models+wasm in dist)
Task 1: Ruling: wrote scaffold by hand instead of npm create vite (wizard refuses non-empty dir); added typescript dev dep + tsc in build — same result as template — cost if wrong: none
Task 2: complete (commit 290a23f, tests: npx vitest run → 15/15 pass). Ruling: added .gitattributes (eol=lf) so gradlew/scripts stay LF — cost if wrong: none
Task 3: complete (commit 6455507, tests: npx vitest run → 30/30 pass). Ruling: needPlate also starts the 1 s cooldown so the prompt isn't spammed every frame — cost if wrong: user waits 1 s before retrying
Task 4: complete (commit 096b007, tests: npx vitest run → 39/39 pass, tsc clean). Manual: camera-blocked panel+Retry seen in browser pane; hand model loads from bundled wasm/models and runs. Live-camera check NOT possible here (pane blocks camera) — user to verify.
Task 4: Ruling: toHandInputs reads result.handedness (handednesses is deprecated in tasks-vision 1.4) — cost if wrong: none
Task 4: Ruling: loadVision returns {mp, fs} and modules take Vision, so tasks-vision is lazily imported (keeps unit tests node-safe) — cost if wrong: none
Task 4: Ruling: isAndroid uses the user agent (works in Chrome and the Capacitor WebView) instead of Capacitor.getPlatform — cost if wrong: a desktop browser spoofing Android UA gets phone limits
Task 4: Ruling: body effects are drawn in one full-screen composite shader on the stage; effect modules set its uniforms instead of owning meshes — one pass is faster on phones — cost if wrong: none
Task 4: Ruling: Hud gained showToast/hideToast/showCountdown/setFps (needed by later tasks) — additive
Task 5: complete (commit eba8332, tests: npx vitest run → 43/43 pass, tsc clean). Manual: Sharingan + Rinnegan shaders rendered on a synthetic canvas video in the browser pane, positioned on the given eye geometry; live face check left to user.
Task 5: Ruling: eyeGeometry takes an optional aspect (video w/h) so the iris radius is in x-normalised units; eyes.update takes (mode, eyes, t) and reads screen mapping from the stage — cost if wrong: none
Task 5: Ruling: .claude/launch.json added for the dev server (dev convenience) — cost if wrong: none
Task 6: complete (commit d3277c6, tests: npx vitest run → 46/46, tsc clean). Manual: invisibility composite + smoke rendered on synthetic video with a synthetic mask in the browser pane; live segmentation left to user.
Task 6: Ruling: plate.capture(onTick, countdownSec) reports the countdown via callback instead of touching the HUD — cost if wrong: none
Task 6: Ruling: mask uploaded as 8-bit R texture (float textures can't be linearly filtered on many phones) — cost if wrong: none
Task 6: Ruling: whole stage passes colours through (no sRGB decode/encode) so plate snapshots match the live video — cost if wrong: slightly different overlay colour tones
Task 6: Ruling (bug found in manual check): capture forces a video texture upload first, else a capture right after start/while throttled was black — cost if wrong: none
Task 6: Ruling: invisibility only fades in once the segmenter has loaded — cost if wrong: short delay on first use
Task 7: complete (commit 03e7b16, tests: npx vitest run → 49/49, tsc clean). Manual: 4 delayed clones rendered behind a moving synthetic figure in the browser pane.
Task 7: Ruling: createClones(stage, liveMask) owns its FrameRing and RT pool; API setActive/push/update/positions instead of update(ring, t) — cost if wrong: none
Task 7: Ruling: clones are composited over the live video (they don't actually need the room plate), but the spec's needPlate gate for clones is kept as approved — cost if wrong: one extra capture step before clones
Task 7: Ruling: composite shader also gained the substitution uniforms (uSubHide/uSubShow/uSubShift) now, used in Task 8 — cost if wrong: none
Task 8: complete (commit 2d9cabd, tests: npx vitest run → 52/52, tsc clean). Manual: log phase (user hidden, upright log, smoke) and return phase (shifted cut-out easing back) rendered on synthetic video.
Task 8: Ruling: substitutionPhase lives in its own pure file (substitutionPhase.ts) so its test doesn't load three — cost if wrong: none
Task 8: Ruling: createSubstitution(stage, smoke).start(bbox, side, tMs) also takes the start time; on trigger the segmenter runs once immediately for a fresh bbox — cost if wrong: none
Task 8: Ruling (bug found in manual check): log mesh needs negative y scale in the y-down overlay — fixed
Task 8: Ruling: segmenter preloads right after Capture room so the first body effect starts instantly — cost if wrong: ~250 KB model loaded earlier
Task 9: complete (commit 822732f, tests: npx vitest run → 52/52). npm run dist:win → release/Jutsu-Cam-Setup-0.1.0.exe (145 MB) + Jutsu-Cam-0.1.0-portable.exe (123 MB). electron . loaded app://bundle/index.html, camera granted, MediaPipe graph ran on live frames. Portable exe loaded its page; camera then reported busy by another app (NotReadableError panel shown correctly).
Task 9: Ruling: electron-builder artifact names set to Jutsu-Cam-Setup-<ver>.exe / Jutsu-Cam-<ver>-portable.exe (no spaces, nicer URLs) instead of plan's "Jutsu Cam Setup" — cost if wrong: none
Task 9: Ruling: dist:win passes --publish never (CI uploads via action-gh-release) — cost if wrong: none
Task 9: Ruling: copy-wasm skips the unused 15 MB module wasm variant (forVisionTasks non-module mode only loads vision_wasm_internal.*) — cost if wrong: app fails to load models; verify on next build
Task 9: Ruling: no CSP added (Electron's dev-only warning); sandbox+contextIsolation+app:// scheme+navigation lock instead — cost if wrong: weaker defense in depth
Task 10: complete (commit bdc255e). cap add android OK (Capacitor 9.2, minSdk 26). Gradle build + on-device check NOT run: only Java 8 on this PC (needs 21) — deferred to CI / user's phone.
Task 10: Ruling: platform.ts keeps UA detection (works in the Capacitor WebView) rather than importing Capacitor — cost if wrong: none
Task 10: Ruling: camera runtime permission relies on Capacitor's BridgeWebChromeClient (no native override) — cost if wrong: camera prompt missing on some phones; verify on device
Task 11: complete (commit 828595d). Workflow written; tag-push run needs the user's GitHub repo — not executed.
Task 11: Ruling: android job falls back to a debug-signed APK when signing secrets are missing (warns), so a first release still produces an installable APK — cost if wrong: none
Task 11: Ruling: workflow also runs on workflow_dispatch (artifacts only, no release) for test builds — cost if wrong: none
Final review: fresh reviewer (opus). Verdict "With fixes": 2 Critical, 3 Important, 11 Minor.
Final: fixed C1 camera switch freezes preview — browser harness (stop old stream, setVideo, change new video colour) RED stayed blue → GREEN turns green; suite 60/60
Final: fixed C2 segmenter timestamp goes backwards on substitution frame — tests/clock.test.ts 'never repeats or goes backwards' RED→GREEN; per-model clocks in hands/face/segment; suite 60/60
Final: fixed I1 held sign re-fires after cooldown / palm-up after substitution cancels — machine tests 'fires only once', 'palm up after substitution does not cancel', 'prompts only once' RED→GREEN; suite 60/60
Final: fixed I2 stale plate after rotation — tests/util.test.ts size watcher RED→GREEN; cameraChanged() clears plate, body modes, substitution; suite 60/60
Final: fixed I3 camera switch re-entrancy — tests/util.test.ts singleFlight RED→GREEN; boot single-flight + switching guard; suite 60/60
Final: Ruling: re-graded Minor 'node_modules packed into exe' to Important (every Windows download ~2x larger) — fixed via electron-builder files exclusion; verified by rebuild size
Final: minor (deferred): model load failure leaves a permanent 'Loading…' toast (ensure/boot have no catch)
Final: minor (deferred): clone/plate render targets allocate unused depth buffers and clone RTs are never freed
Final: minor (deferred): decodeURIComponent in Electron protocol handler can throw on malformed % (no security impact)
Final: minor (deferred): Electron grants all 'media' (would include mic if ever requested)
Final: minor (deferred): build.gradle comment says local release builds use debug signing (they are unsigned); versionCode/versionName don't track the tag
Final: minor (deferred): both CI jobs create the GitHub release in parallel (possible race); workflow_dispatch from a branch with '/' breaks the APK filename
Final: minor (deferred): a relaxed curled second hand reads as 'fist' and blocks the other hand's sign
Final: minor (deferred): debug overlay doesn't draw the segmentation mask (spec §9)
Final: minor (deferred): no integration tests for eyes-hidden-when-face-lost / camera-switch side effects
Final: Ruling on declined-to-judge items: shader look, finger thresholds, fps targets, Android camera prompt, CSP, clones plate gate, open-palm-while-talking, smoothing alpha per frame — all stand as reviewer said (need a live device or are spec-intended) — cost if wrong: found during user's device test
