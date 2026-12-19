# Jutsu Cam phase 3A: one sign per jutsu, your own signs, eye stages, lasting Swap

Approved by the user on 2026-12-19 ("okay do it"), from the design in the conversation.
Phase 3 is three projects, in this order: **A** (this doc), **B** (realistic look and a new interface), **C** (a Windows virtual camera that every app can use). B and C get their own designs.

## Why

The seals (🙌 then three signs) were too hard to land live. The user wants every jutsu to work with one easy sign, the freedom to record their own signs, an eye power that levels up like the anime's, and Swap to stay on rather than last 1.5 seconds. The goal is to pull off jutsu live in calls without fighting the controls.

## Goals

1. **One sign per jutsu, with no sequences.** Every jutsu has one default sign held for half a second. The seals, 🙌 and the seal strip are removed.
2. **Record your own signs ("My signs").** For any jutsu, the user records their own sign (one or two hands). The app learns it from the hand shape. A recorded sign replaces that jutsu's default. Users can reset any jutsu, or all of them, to the defaults.
3. **Eye stages.** The eye sign goes up one stage each time: 1 → 2 → 3 → 4 → back to 1. Each step up gets a flash and a sound. A separate sign toggles pale **Moon Eyes**. **Covering your eyes with a palm** for half a second turns any eye mode off.
4. **Swap lasts.** Swap puts the crate in your place until you repeat its sign or show 🖐. Then you slide back in.

## Non-goals

- Realistic look, grain, colour matching and the interface overhaul belong to project B. A only adds the screens it needs, in the current style.
- The system-wide camera belongs to project C.
- No sign sharing between devices. Signs are stored on each device.

## Anti-goals

- Signs that fire by accident while you move between signs or talk with your hands. Every sign is still held for 500 ms, and a sign must be released before it works again.
- Copying the anime's eye designs or names. The designs stay original, because the repository and downloads are public. The user was told this.

## Signs and jutsu (defaults)

| Sign | Jutsu | Kind |
|---|---|---|
| ✌️ two fingers | Eyes: next stage (1 Ember → 2 Crimson Bloom → 3 Eclipse → 4 Storm → 1) | eye slot |
| 🤟 three fingers | Moon Eyes on/off | eye slot |
| palm over your eyes | Eyes off (fixed, not recordable) | eye slot |
| ☝️ one finger | Invisibility on/off 📷 | body slot |
| ✌️✌️ both hands | Echo Clones on/off 📷 | body slot |
| ✊ fist | Swap on/off 📷 | body slot |
| 🤙 thumb and pinky | Shadow Flame on/off | body slot |
| 🤘 index and pinky | Fire Breath | one-shot |
| 👍 thumb up | Raven Scatter 📷 | one-shot |
| 👌 OK | Vortex Step 📷 | one-shot |
| 🖐 open palm | Cancel everything (eyes included) | — |

📷 = needs Capture room first (as today).

Rules:
- The eye slot holds one of: none, stage 1–4, moon. The body slot holds one of: none, invisible, clones, swap, shadowFlame. Starting a body jutsu replaces the current one.
- ✌️ while Moon Eyes are on goes to stage 1. 🤟 while a stage is on switches to Moon Eyes; 🤟 again turns them off.
- Raven Scatter or Vortex Step while Swap is on ends Swap at once (no slide back) and plays the one-shot. Other body modes pause during a one-shot, as today.
- Hold 500 ms, a 1000 ms cooldown after any trigger, a 150 ms grace for dropouts, and a sign blocked until released: all unchanged.

## Recording your own sign

- In the ☰ panel, every jutsu row shows its sign and a **Record** button. A row with a recorded sign also shows **Reset**. At the bottom is **Reset all signs**.
- Record flow, in the panel: "Get ready… 3, 2, 1", then "Hold your sign" with a 3-second progress bar. Frames with at least one hand are collected, then the panel shows "Saved" or "No hand seen — try again". While recording, jutsu don't fire.
- **Hand count:** a sign is one-handed or two-handed, whichever most collected frames had.
- **Conflict warning:** if most of the new samples match another jutsu's sign (recorded or default), the panel says "This looks like <jutsu>'s sign" with **Save anyway** and **Try again**.
- Stored in `localStorage` under `jutsuCam.customSigns` as JSON: `{ version: 1, signs: { [jutsu]: { hands: 1 | 2, samples: number[][] } } }`. At most 40 samples per sign, spread evenly over the recording.

### Matching (builder's call within these rules)
- **Features:** for each hand, the 21 points relative to the wrist, divided by palm size (wrist → middle-finger knuckle). With two hands, order them left to right on screen and add the vector between the wrists, also divided by palm size.
- **Distance:** mean point-to-point distance between feature sets with the same hand count. A frame matches a recorded sign when its nearest sample is under a fixed threshold (start at 0.35 and tune it in tests with the fixtures). When several match, the nearest wins.
- **Order each frame:**
  1. Palm over the eyes, when an eye mode is on.
  2. A recorded sign.
  3. The default rule-based sign, unless that jutsu has a recorded sign (then the default does nothing).

## Eye stages and Moon Eyes (original designs)

All are drawn in shaders inside the eyelid outline, as today.
1. **Ember**: the current gold slit eye with turning rays.
2. **Crimson Bloom**: a deep red iris with a slowly turning four-petal flower pattern and a dark pupil.
3. **Eclipse**: a black iris with a bright red eight-point blade ring that spins, and a glowing rim.
4. **Storm**: the current icy blue eye with lightning.
- **Moon Eyes**: a pale lilac-white iris with no pupil and a soft glow, plus faint veins on the skin around each eye. The veins are drawn outside the eyelid and fade in.
- **Step-up flash:** the existing 0.6 s intro animation replays, plus a short white flash ring around each eye and the shimmer sound.

**Palm over the eyes:** an eye mode is on and a hand's palm centre (the average of points 0, 5, 9, 13 and 17) is within one eye-width of either eye's centre. The last eye positions seen within the past second are used, because the face tracker often loses the face under a hand. This check runs before any other sign, so the open palm doesn't count as 🖐 cancel.

## Swap (lasting)

- **On:** the user is found (as today), with a puff, the crate in their place, and the user hidden. It stays on until turned off.
- **Off** (its sign again, or 🖐): a whoosh, then the user slides back in from the side over 1.5 s as today, and the crate fades.
- If the user can't be found when Swap starts, there's a puff and Swap is not switched on.

## Other changes

- **Removed:** the seal code (combos, seal state and events, openBoth, the seal strip, the combo list and next-step hints) and fist → open substitution. The README and ☰ list are updated to match.
- **Tutorial steps:**
  1. Welcome
  2. ✌️ eyes on
  3. ✌️ again: stage 2
  4. Palm over your eyes: off
  5. 🤘 Fire Breath
  6. Done: 📷 Capture room, and ☰ to see and record signs
- **The hold badge** shows the jutsu the held sign will fire, for example "✌️ Eyes", or a recorded sign's jutsu name.

## Constraints

- Free stack only, and no new dependencies. Matching is a few lines of TypeScript.
- Must keep about 30 fps on a mid-range phone. Matching is at most 10 signs × 40 samples × 21 points per frame, which is cheap.
- Electron, Meeting mode and the Android build are unchanged.

## Approaches considered

- **Fixed signs only** (simpler): rejected, because the user explicitly asked to train their own.
- **A trained ML classifier** (a small neural net trained in the browser): heavier and slower to train, and needs many samples. Nearest-neighbour on hand shape learns from one 3-second recording. **Chosen: nearest-neighbour.**
- **Recorded signs alongside the defaults** instead of replacing them: rejected, because two signs firing one jutsu, and the default colliding with someone else's recorded sign, would confuse people.

## Builder calls (made by me, Claude, not the user)

- After stage 4 the eye sign wraps to stage 1.
- 🖐 cancel also turns the eyes off.
- Palm-over-eyes off can't be re-recorded.
- New default signs: 🤘 Fire Breath, 👍 Raven Scatter, 🤙 Shadow Flame, 👌 Vortex Step, ✊ Swap.
- Signs are stored on the device in `localStorage`.
- The match threshold is tuned from tests, then from the user's live testing.
