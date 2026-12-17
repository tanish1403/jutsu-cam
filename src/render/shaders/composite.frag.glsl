// Draws the camera image cover-fitted to the screen, plus the body effects.
// "Top-down" uv: (0,0) is the top-left of the video image.
uniform sampler2D uVideo;
uniform sampler2D uMask;   // live person mask, top row at v=0
uniform sampler2D uPlate;  // empty-room image (same orientation as uVideo)
uniform vec2 uScreen;      // screen size in CSS px
uniform vec2 uFitSize;     // cover-fitted video size in CSS px
uniform vec2 uFitOffset;   // its top-left offset in CSS px
uniform float uMirror;     // 1 = mirror horizontally
uniform float uTime;       // seconds

// Invisibility
uniform float uInvis;      // strength 0..1

// Shadow clones: delayed video frames + masks (render targets, same orientation as uVideo)
uniform sampler2D uC0;
uniform sampler2D uC1;
uniform sampler2D uC2;
uniform sampler2D uC3;
uniform sampler2D uCM0;
uniform sampler2D uCM1;
uniform sampler2D uCM2;
uniform sampler2D uCM3;
uniform vec4 uCloneOff;    // horizontal offset of each clone, as a fraction of screen width
uniform float uCloneCount;
uniform float uCloneScale;
uniform float uClonesAlpha;

// Substitution
uniform float uHide;       // 0..1: replace the user with the empty room (swap, ravens, vortex)
uniform float uSubShow;    // 0..1: draw the user's cut-out shifted by uSubShift
uniform float uSubShift;   // fraction of screen width

// Vortex Step
uniform float uVortex;        // twist 0..1
uniform vec2 uVortexCenter;   // top-down video uv
uniform float uVortexRadius;  // in video uv (height units)

// Shadow Flame
uniform float uShadowFlame; // strength 0..1

varying vec2 vUv;

float hash21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
}

vec4 vid(sampler2D t, vec2 uvTop) { return texture2D(t, vec2(uvTop.x, 1.0 - uvTop.y)); }
float msk(vec2 uvTop) { return texture2D(uMask, uvTop).r; }
float inside(vec2 uv) { return step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0); }

vec2 screenToUv(vec2 px) {
  vec2 uv = (px - uFitOffset) / uFitSize;
  if (uMirror > 0.5) uv.x = 1.0 - uv.x;
  return uv;
}

// One clone: the delayed frame shifted by dx and scaled about the bottom of the screen.
void addClone(sampler2D vt, sampler2D mt, float dx, vec2 px, inout vec3 cc, inout float acc) {
  vec2 anchor = vec2(uScreen.x * (0.5 + dx), uScreen.y);
  vec2 q = (px - anchor) / uCloneScale + anchor - vec2(dx * uScreen.x, 0.0);
  vec2 cu = screenToUv(q);
  float cm = smoothstep(0.35, 0.65, vid(mt, cu).r) * inside(cu);
  float a = cm * (1.0 - acc);
  cc += vid(vt, cu).rgb * a;
  acc += a;
}

void main() {
  vec2 px = vec2(vUv.x, 1.0 - vUv.y) * uScreen;
  vec2 uv = screenToUv(px);
  vec3 col = vid(uVideo, uv).rgb;
  float raw = msk(uv);
  float m0 = smoothstep(0.3, 0.7, raw);

  if (uClonesAlpha > 0.001 && uCloneCount > 0.5) {
    vec3 cc = vec3(0.0);
    float acc = 0.0;
    addClone(uC0, uCM0, uCloneOff.x, px, cc, acc);
    if (uCloneCount > 1.5) addClone(uC1, uCM1, uCloneOff.y, px, cc, acc);
    if (uCloneCount > 2.5) addClone(uC2, uCM2, uCloneOff.z, px, cc, acc);
    if (uCloneCount > 3.5) addClone(uC3, uCM3, uCloneOff.w, px, cc, acc);
    col = mix(col, cc / max(acc, 1e-4), acc * (1.0 - m0) * uClonesAlpha); // clones stand behind the live user
  }

  if (uInvis > 0.001) {
    vec2 wob = vec2(sin(uv.y * 45.0 + uTime * 3.1), cos(uv.x * 38.0 + uTime * 2.6)) * 0.006;
    vec3 bg = vid(uPlate, uv + wob * m0).rgb;
    vec3 inv = mix(bg, col, 0.06);                                    // faint ghost of the real image
    float edge = smoothstep(0.12, 0.45, raw) * (1.0 - smoothstep(0.55, 0.9, raw));
    inv += vec3(0.55, 0.85, 1.0) * edge * (0.3 + 0.2 * sin(uTime * 6.0 + uv.y * 30.0));
    col = mix(col, mix(col, inv, max(m0, edge)), uInvis);
  }

  if (uShadowFlame > 0.001) {
    // A pixel just outside the user is inside a flame tongue if the user is a short, noisy distance below it
    // (flames rise), or beside it (flames hug the sides). Tongues scroll upward over time.
    // n1 picks tall and short tongues along the outline (changing over time); n2 adds flicker.
    float n1 = vnoise(vec2(uv.x * 22.0 + uv.y * 6.0, uTime * 1.6));
    float n2 = vnoise(vec2(uv.x * 50.0, uv.y * 30.0 + uTime * 6.0));
    float reach = 0.11 * (0.12 + 1.1 * n1 * n1 + 0.25 * n2);
    float sway = (n2 - 0.5) * 0.012;
    float f = 0.0;
    for (int i = 1; i <= 4; i++) {
      float k = float(i) / 4.0;
      float below = smoothstep(0.4, 0.6, msk(uv + vec2(sway, reach * k)));
      float beside = max(smoothstep(0.4, 0.6, msk(uv + vec2(reach * k * 0.45, reach * k * 0.2))),
                         smoothstep(0.4, 0.6, msk(uv - vec2(reach * k * 0.45, -reach * k * 0.2))));
      f = max(f, max(below, beside * 0.8) * (1.0 - 0.65 * (k - 0.25)));
    }
    float core = smoothstep(0.4, 0.6, msk(uv + vec2(sway, reach * 0.22)));     // hot band right at the outline
    float flame = f * (1.0 - m0);
    vec3 fc = mix(vec3(0.165, 0.04, 0.29), vec3(1.0, 0.235, 0.675), core * 0.85); // #2a0a4a → #ff3cac
    col = mix(col, fc, clamp(flame * 1.15, 0.0, 1.0) * uShadowFlame);
    // A faint violet rim just inside the outline ties the flames to the body.
    float rim = smoothstep(0.35, 0.6, raw) * (1.0 - smoothstep(0.6, 0.9, raw));
    col += vec3(0.5, 0.1, 0.7) * rim * 0.35 * uShadowFlame;
  }

  if (uVortex > 0.001) {
    // Work in a space where the vortex is round: x scaled by the video's aspect ratio.
    float aspect = uFitSize.x / uFitSize.y;
    vec2 d = (uv - uVortexCenter) * vec2(aspect, 1.0);
    float r = length(d);
    float R = uVortexRadius;
    if (r < R) {
      float k = 1.0 - r / R;
      float ang = uVortex * 10.0 * k * k;
      vec2 sd = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * d * (1.0 + 3.0 * uVortex); // swirl + pull inward
      vec2 su = uVortexCenter + sd / vec2(aspect, 1.0);
      float um = smoothstep(0.3, 0.7, msk(su)) * inside(su) * (1.0 - uHide);
      vec3 inner = mix(vid(uPlate, uv).rgb, vid(uVideo, su).rgb, um);
      col = mix(col, inner, smoothstep(R, R * 0.9, r));
      // Light motes drifting around the centre.
      float a = atan(d.y, d.x) + uTime * 2.5 * (0.5 + k);
      vec2 cell = vec2(floor(a * 8.0), floor(r / R * 10.0));
      col += vec3(0.25, 0.95, 0.82) * step(0.93, hash21(cell)) * k * uVortex * 0.8;
    }
    // Dark ring with a teal (#3ff2d0) rim.
    float ring = 1.0 - smoothstep(0.0, R * 0.08, abs(r - R * 0.95));
    col = mix(col, vec3(0.02, 0.05, 0.06), ring * 0.5 * uVortex);
    col += vec3(0.25, 0.95, 0.82) * (1.0 - smoothstep(0.0, R * 0.025, abs(r - R * 0.95))) * 0.7 * uVortex;
  }

  // Hiding uses a wider mask than m0 so no fringe of the user is left at the soft mask edge.
  if (uHide > 0.001) col = mix(col, vid(uPlate, uv).rgb, smoothstep(0.05, 0.35, raw) * uHide);
  if (uSubShow > 0.001) {
    vec2 cu = screenToUv(px - vec2(uSubShift * uScreen.x, 0.0));
    float cm = smoothstep(0.3, 0.7, msk(cu)) * inside(cu);
    col = mix(col, vid(uVideo, cu).rgb, cm * uSubShow);
  }
  gl_FragColor = vec4(col, 1.0);
}
