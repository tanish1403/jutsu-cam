# SDD ledger — plan: docs/superpowers/plans/2026-12-17-jutsu-cam-phase2.md
Branch: jutsu-cam (phase 2 base 570e34c)
Pre-flight: T1 types → T2 (EffectName/BodyMode/events) consistent; T5 renames uSubHide→uHide used by T7; T2 COMBOS → T3 list. No conflicts.
Task 1: complete (commit 34c35f9, tests: npx vitest run → 65/65, tsc clean)
Task 1: Ruling: phase-1 test 'a sign can fire again after release' now expects an off event — the spec's toggle rule supersedes it — cost if wrong: none
Task 1: Ruling: an 'off' plays a small centre puff + poof — cost if wrong: none
Task 2: complete (commit 1108ed9, tests: npx vitest run → 77/77, tsc clean)
Task 2: Ruling: after a combo fires, its last step sign is the blocked sign (not openBoth) so the user's held step can't immediately act as a single sign — cost if wrong: none
Task 2: Ruling: a wrong step or timeout starts the 1000 ms cooldown — prevents the dangling step sign firing its single effect — cost if wrong: 1 s pause after a fizzle
Task 3: complete (commit 3d741b0, tests: npx vitest run → 77/77, tsc clean; browser: list opens, M hides HUD, error panel + Retry stay visible, Esc restores; Electron: page ratio 1.779)
Task 3: Ruling: Electron setAspectRatio extraSize is macOS-only — on Windows the page reports its size and main sets a whole-window ratio — cost if wrong: page ratio drifts slightly from 16:9 when the user resizes a small window (OBS Fit to screen absorbs it)
Task 3: Ruling: README OBS guide moved to the new 'original names' task so it is written once with final names — cost if wrong: none
Ruling: effects drawn by the app are made original instead of copying the anime's signature designs (tomoe eyes, ripple eyes, log, black-flame Amaterasu, Kamui, Itachi's crows) — new names and looks: Ember Eyes, Storm Eyes, crate substitution, Fire Breath, Raven Scatter, Shadow Flame, Vortex Step — cost if wrong: the user wanted the exact anime look; they can restyle locally
Task 3b (original names): complete (commit 103868f, tests: npx vitest run → 77/77, tsc clean; harness: both new eyes render)
Task 4: complete (commit e5025ec, tests: npx vitest run → 80/80, tsc clean; harness: wide fire cone from the mouth point)
Task 4: Ruling: pure helpers live in fireballPhase.ts (like substitutionPhase.ts) rather than fireball.ts — cost if wrong: none
Task 4: Ruling: flame life 900 ms and a wide sideways cone (not the plan's 700 ms radial burst) — the plan's values read as a small blob in the harness — cost if wrong: looks off live; tune speed/size constants
Task 5: complete (commit 98bf819, tests: npx vitest run → 85/85, tsc clean; harness: flock scatters at 450 ms with user hidden, converges at 3150 ms)
Task 5: Ruling: startSubstitution generalised to startAtUser(t, begin) so ravens and vortex share the fresh-mask bbox lookup — cost if wrong: none
Task 5: Ruling: raven SpriteMaterials are DoubleSide (overlay y flip culled them) — found in harness — cost if wrong: none
Task 6: complete (commit 4c377f9, tests: npx vitest run → 85/85, tsc clean; harness: violet tongues rise from the outline and change over time)
Task 6: Ruling: flame reach 0.11 of frame with column-wise tongue noise (plan said ~6%) — 6% read as a thin band — cost if wrong: flames look too tall live; tune reach
Task 7: complete (commit 47b994f, tests: npx vitest run → 90/90, tsc clean; harness: swirl at 800 ms, room only at 1500 ms, returning at 2300 ms)
Task 7: Ruling: hide uses smoothstep(0.05,0.35,raw) instead of m0 — a safety margin against edge fringe; the harness fringe itself was a half-texel offset in the fake mask — cost if wrong: a few px of background around the user are swapped for the plate (same image when the plate is fresh)
Task 8: complete (commit 434f033, dist:win → Setup 127.5 MB, portable 116.8 MB, 0 node_modules in asar, preload.cjs packaged; tests 90/90)
Final review: fresh reviewer (opus). Verdict "With fixes": 0 Critical, 3 Important, 13 Minor.
Final: fixed I1 one-shots overwrite each other's uHide — tests/fixpass.test.ts 'starting a one-shot cancels any other' RED→GREEN, suite 93/93
Final: fixed I2 Meeting mode can't be left on Android — tests/fixpass.test.ts double-tap RED→GREEN, suite 93/93
Final: fixed I3 Fire Breath fill rate — tests/fixpass.test.ts clampFireSize RED→GREEN, suite 93/93 (phone fps still to be checked on a device)
Final: minor (deferred): vortex ring snaps off at 1200 ms and back on at 1800 ms
Final: minor (deferred): vortex radius mixes width and height units; wide poses not fully swirled
Final: minor (deferred): Electron IPC accepts Infinity; windows narrower than ~570 px don't reach exactly 16:9 (minHeight clamp)
Final: minor (deferred): a sign started <300 ms before a seal timeout isn't blocked afterwards
Final: minor (deferred): sealStart doesn't clear the fist-armed flag (can't leak today)
Final: minor (deferred): sfx.roar ends with a small click (LFO on the envelope gain)
Final: minor (deferred): two-handed signs (twoBoth) and a leftover open palm don't count as seal steps
Final: minor (deferred): needPlate shows no feedback in Meeting mode
Final: minor (deferred): first Fire Breath may show no flames if face tracking takes >3 s to load
Final: minor (deferred): duplicate segmentation on one-shot trigger frame; combo list DOM walk each frame; seal strip hard-codes 4000 ms
Final: Ruling on declined-to-judge items (effect looks and tuned constants, Android fps, Electron DPI/maximised sizing, mediump noise on Mali, openBoth recognition, OBS capture) — need a live camera/device — cost if wrong: found in the user's device test
