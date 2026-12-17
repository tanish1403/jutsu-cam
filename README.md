# Jutsu Cam

Make ninja hand signs at your camera and watch live anime-style effects: glowing eyes, shadow clones, invisibility and the substitution jutsu. Runs on Windows and Android, entirely on your device. No video ever leaves it.

> **Unofficial fan project.** Not affiliated with or endorsed by the creators or publishers of *Naruto*. Non-commercial, made for fun. All artwork and sounds are generated in code.

## Signs

Hold a sign for **half a second**. The ring in the top-left fills up while you hold it.

| Sign | Effect |
|---|---|
| ✌️ Two fingers (index + middle), one hand | **Sharingan**: red eyes with spinning tomoe |
| 🤟 Three fingers (index + middle + ring), one hand | **Rinnegan**: purple ripple eyes |
| ☝️ One finger (index) | **Invisibility**: you fade into a shimmering outline |
| ✌️ Two fingers on **both** hands | **Shadow Clones**: copies of you appear beside you |
| ✊ Fist, then 🖐 open palm within 1 second | **Substitution**: poof, a log appears, and you reappear to the side |
| 🖐 Open palm on its own | **Cancel**: clears all effects |

Invisibility, clones and substitution need a photo of the empty room first. Press **📷 Capture room**, step out of view during the 3-2-1 countdown, then step back in.

Tips:
- Use good, even lighting.
- Keep your hand fully in the frame, palm facing the camera.
- Turn on 🐞 to see the tracking points and frame rate.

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
| [Node.js](https://nodejs.org) 20 or newer | everything |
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
- **Signs:** `src/gestures/` turns hand points into signs, and signs into effects. It handles hold timing, the cooldown and fist → open.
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
