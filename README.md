# Jutsu Cam

Make ninja-style hand signs at your camera and watch live effects: glowing eyes, echo clones, invisibility, fire breath and more. Runs on Windows and Android, entirely on your device. No video ever leaves it.

> A just-for-fun project inspired by ninja anime. Every effect, sound and drawing is an original design generated in code.

## Signs

Hold a sign for **half a second**. The ring in the top-left fills up while you hold it. Show the sign of an effect that's already on to **turn it off**.

| Sign | Effect |
|---|---|
| ✌️ Two fingers (index + middle), one hand | **Ember Eyes**: molten-gold eyes with a slit pupil |
| 🤟 Three fingers (index + middle + ring), one hand | **Storm Eyes**: icy blue eyes crackling with lightning |
| ☝️ One finger (index) | **Invisibility** 📷: you fade into a shimmering outline |
| ✌️ Two fingers on **both** hands | **Echo Clones** 📷: copies of you appear beside you |
| ✊ Fist, then 🖐 open palm within 1 second | **Swap** 📷: poof, a wooden crate takes your place, and you reappear to the side |
| 🖐 Open palm on its own | **Cancel**: clears all effects |
| 🙌 Both palms open | **Start a seal** (see below) |

## Seals

Show 🙌 both palms for half a second to start a seal. You then have **6 seconds** to make three signs with one hand, holding each for a moment (you can keep the other palm up). The strip at the top shows the signs that can come next. A sign that fits no seal is ignored (the strip shakes), so just make the right one. While a seal is open, single signs don't trigger their own effects. Running out of time ends the seal with a small puff.

| Seal | Jutsu |
|---|---|
| ✊ → ✌️ → 🤟 | **Fire Breath**: fire streams from your mouth for 3 seconds |
| ✌️ → ☝️ → ✊ | **Raven Scatter** 📷: you burst into a flock of ravens, then they fly back and you reappear |
| 🤟 → ✌️ → ☝️ | **Shadow Flame**: violet flames burn along your outline (do the seal again to put them out) |
| ☝️ → ✊ → ☝️ | **Vortex Step** 📷: a swirling vortex pulls you in, then returns you |

Press **☰** to see every sign and seal on screen. It lights up each step as you make it.

A short guided tutorial opens the first time you start the app. Press **❓** to replay it.

📷 These need a photo of the empty room first. Press **📷 Capture room**, step out of view during the 3-2-1 countdown, then step back in.

Tips:
- Use good, even lighting.
- Keep your hand fully in the frame, palm facing the camera.
- Turn on 🐞 to see the tracking points and frame rate.

## Use it in Zoom, Meet, Teams or WhatsApp (Windows)

Jutsu Cam can't appear as a webcam by itself, but the free OBS Studio can pass it on:

1. Install [OBS Studio](https://obsproject.com/) (free).
2. Open Jutsu Cam and close any other app that's using your webcam.
3. In OBS, add a source: **+** → **Window Capture** → pick `[Jutsu Cam.exe]: Jutsu Cam`.
4. Right-click the source → **Transform** → **Fit to screen**.
5. Click **Start Virtual Camera** in OBS.
6. In Zoom, WhatsApp or your call app, open the video settings and pick **OBS Virtual Camera**.
7. In Jutsu Cam, press **🎥** (or the **M** key) for **Meeting mode**. It hides the buttons and labels and keeps the window at 16:9, so the call only shows you and the effects. Press **M** or **Esc** to leave it.

Notes:
- Jutsu Cam uses your real webcam and the call app uses OBS's, so they don't fight over the camera.
- When Jutsu Cam is closed, the OBS camera shows nothing. Switch the call back to your real webcam.
- On Android this isn't possible: phones don't let one app replace the camera for other apps.

## Download and install

Get the latest files from the [Releases page](../../releases).

### Windows

1. Download `Jutsu-Cam-Setup-x.y.z.exe` (installer) or `Jutsu-Cam-x.y.z-portable.exe` (no install).
2. The app isn't code-signed, so Windows may say **"Windows protected your PC"**. Click **More info → Run anyway**.
3. Allow camera access if Windows asks. It's in *Settings → Privacy & security → Camera*.

### Android

1. Download `Jutsu-Cam-x.y.z.apk` on your phone.
2. Open it. If Android asks, allow your browser or file manager to **install unknown apps**.
3. Open Jutsu Cam and allow camera access.

## Developing

All tools are free.

| Tool | Needed for |
|---|---|
| [Node.js](https://nodejs.org) 24 or newer | everything |
| [Android Studio](https://developer.android.com/studio) (includes the Android SDK and Java 21) | Android builds |

```bash
npm install
npm run dev          # open http://localhost:5173 in Chrome
npm run dev:phone    # HTTPS on your Wi-Fi, to test on a phone (accept the certificate warning)
npm test             # unit tests
npm run electron:dev # run the Windows app
npm run dist:win     # build the Windows .exe files into release/
npm run android:run  # build and run on a USB-connected Android phone (USB debugging on)
```

The first `npm run dev` or `npm run build` downloads Google's free MediaPipe models (about 12 MB) into `public/models/`.

### How it works

- **Tracking:** [MediaPipe](https://ai.google.dev/edge/mediapipe) finds your hands (every frame), your face and irises (only while an eye effect is on), and your body outline (only while a body effect is on).
- **Signs:** `src/gestures/` turns hand points into signs, and signs into effects. It handles hold timing, the cooldown, fist → open, toggling off and seal combos (`combos.ts`).
- **Effects:** drawn with [Three.js](https://threejs.org) and GLSL shaders in `src/render/`.
- **Apps:** Electron wraps the web app for Windows (`electron/`), and Capacitor wraps it for Android (`android/`).

## Releasing

Pushing a tag such as `v0.1.0` makes GitHub Actions build the Windows `.exe` files and the Android `.apk`, and attach them to a GitHub Release:

```bash
git tag v0.1.0
git push origin v0.1.0
```

### One-time: Android signing key

A signed APK lets new versions install over old ones. Create a key once and keep it safe. If you lose it, users must uninstall before updating.

```bash
keytool -genkeypair -v -keystore release.keystore -alias jutsucam -keyalg RSA -keysize 2048 -validity 10000
```

Then, in the GitHub repo, go to **Settings → Secrets and variables → Actions** and add:

| Secret | Value |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | the keystore as base64. PowerShell: `[Convert]::ToBase64String([IO.File]::ReadAllBytes("release.keystore"))` |
| `ANDROID_KEYSTORE_PASSWORD` | the keystore password |
| `ANDROID_KEY_ALIAS` | `jutsucam` |
| `ANDROID_KEY_PASSWORD` | the key password |

Without these secrets, CI still builds a debug-signed APK.

Never commit `release.keystore`; `.gitignore` already excludes `*.keystore`.

## License

[MIT](LICENSE)
