# Jutsu Cam Phase 2: Design

Date: 2026-12-17
Status: approved by the user
Builds on: `2026-12-17-jutsu-cam-design.md` (Phase 1, built on branch `jutsu-cam`)

## 1. Intent

The user wants more to play with, and wants to use the effects in video calls.

- Toggle effects off with the same sign.
- Naruto-style multi-sign seals, with a list that shows them.
- Use Jutsu Cam as the camera in WhatsApp desktop and Zoom calls on Windows.
- More jutsu, starting with Itachi's crow genjutsu.

## 2. Goals

1. **Toggle.** Showing the sign of an active mode turns that mode off.
   - Applies to the eye modes (✌️ Sharingan, 🤟 Rinnegan), the body modes (☝️ invisibility, ✌️✌️ clones) and Amaterasu.
   - Done means: an effect toggles on and off with its own sign.
   - One-shot effects (substitution, Fireball, Crow Genjutsu, Kamui) just play.
   - 🖐 cancel still clears everything.
2. **Seal mode and combos.**
   - Both open palms 🙌 (a new frame sign, `openBoth`) held 500 ms starts **seal mode**, which lasts 4 s.
   - In seal mode:
     - Single-sign effects are suspended.
     - Each step registers after a 300 ms hold; the same sign twice in a row needs a release in between.
     - Three steps that match a combo fire it and end seal mode.
     - A wrong step, or the 4 s running out, ends seal mode with a short "fizzle" (a small puff).
   - A **☰ Jutsu list** panel lists every sign and combo, and highlights combo progress live.
3. **Meeting mode.**
   - A 🎥 button, or the M key, hides all HUD chrome: the toolbar, badge, toasts and debug overlay. Esc or M leaves it, and a small fading hint explains this on entry.
   - In Electron, the window content is locked to 16:9 while Meeting mode is on.
   - The README documents OBS Window Capture → Virtual Camera → selecting it in Zoom or WhatsApp, and explains that the feed is blank while Jutsu Cam is closed.
4. **New jutsu**, procedural art only:

| Combo | Jutsu | Kind | Needs plate | Behaviour |
|---|---|---|---|---|
| ✊ → ✌️ → 🤟 | **Fireball** | one-shot, 3 s | no | A fire particle stream from the mouth centre (face landmarks), aimed at the camera and spreading |
| ✌️ → ☝️ → ✊ | **Crow Genjutsu** | one-shot, about 3.5 s | yes | The user dissolves into about 60 flapping crows that fly outward. The user is hidden (plate) for about 1.5 s, then the crows converge back and the user reappears |
| 🤟 → ✌️ → ☝️ | **Amaterasu** | toggle (body-like) | no | Black flames with a dark-red core licking upward along the user's outline (mask edge) |
| ☝️ → ✊ → ☝️ | **Kamui** | one-shot, about 3 s | yes | A swirl distortion centred on the user twists them into a point and away, leaving the plate. Then it reverses and the user returns |

## 3. Non-goals

- Real interlocked hand seals, or teaching custom seals. This is a possible later addition.
- A built-in virtual camera driver. The user chose OBS.
- Any Android "camera for other apps": it is impossible without root.
- Recording clips.

## 4. Anti-goals

- Doing a combo accidentally triggers single-sign effects. Seal mode must suspend them.
- Meeting mode leaks UI into the call.
- The new effects push the frame rate below the Phase 1 targets on a phone. Particle counts are capped, and Android uses lower counts.

## 5. Constraints

- **Inherited from Phase 1:**
  - Free and open source tools only.
  - Everything on the device.
  - The 500 ms hold, 1000 ms cooldown and 150 ms grace.
  - The release-before-refire rule.
  - Per-model timestamp clocks.
- **Face and segmentation run only when needed:**
  - Fireball needs face tracking while it plays.
  - Amaterasu, Crow Genjutsu and Kamui need segmentation while active.

## 6. Approaches considered

**Calls:**
- **OBS Virtual Camera plus Meeting mode:** chosen by the user.
- **A built-in Windows virtual camera** (Media Foundation, Windows 11 only, native code, needs admin): rejected for size and risk.

**Combos:**
- **Seal mode started by both palms:** chosen.
- **Plain sign sequences:** rejected, because each step would fire that sign's own effect.
- **Trained interlocked seals:** rejected, because MediaPipe loses fingers when hands overlap.

## 7. Calls made by Claude

- **The combo table above.**
- **Seal timings:** 4 s window and 300 ms step hold.
- **Amaterasu is a toggle that can coexist with eye modes**, and it occupies the body slot (so `BodyMode` gains `'amaterasu'`).
- **Crow and Kamui count as one-shots like substitution;** body modes pause while they play.
- **Meeting mode exists in Android too** (it just hides the HUD); the 16:9 lock is Electron only.

## 8. Left to the builder

- Particle looks and counts.
- The crow sprite drawing.
- The flame shader details.
- The panel styling.

## 9. Amendment: original designs (during the build)

The app draws every effect itself, so it uses original designs instead of copying the anime's signature looks. The behaviour, signs, timings and combos above are unchanged; only names and looks change.

| Was | Now | Look |
|---|---|---|
| Sharingan | **Ember Eyes** (`ember`) | Molten-gold iris, turning six-ray starburst, sparks, slit pupil |
| Rinnegan | **Storm Eyes** (`storm`) | Icy blue iris with lightning arcs, flickering electric rim |
| Shadow Clones | **Echo Clones** (`clones`) | Unchanged |
| Substitution (log) | **Swap** (`substitution`) | A wooden crate is the decoy |
| Fireball | **Fire Breath** (`fireball`) | As specified |
| Crow Genjutsu | **Raven Scatter** (`ravens`) | Original procedural ravens |
| Amaterasu | **Shadow Flame** (`shadowFlame`) | Violet-indigo flames with a hot magenta core, not black fire |
| Kamui | **Vortex Step** (`vortex`) | Teal-edged swirl with drifting light motes |

The README drops the franchise references and describes the app as inspired by ninja anime.
