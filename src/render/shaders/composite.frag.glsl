// Draws the camera image cover-fitted to the screen, plus the body effects.
// "Top-down" uv: (0,0) is the top-left of the video image.
uniform sampler2D uVideo;
uniform sampler2D uMask;   // person mask, top row at v=0
uniform sampler2D uPlate;  // empty-room image (same orientation as uVideo)
uniform vec2 uScreen;      // screen size in CSS px
uniform vec2 uFitSize;     // cover-fitted video size in CSS px
uniform vec2 uFitOffset;   // its top-left offset in CSS px
uniform float uMirror;     // 1 = mirror horizontally
uniform float uTime;       // seconds
uniform float uInvis;      // invisibility strength 0..1
varying vec2 vUv;

vec4 vid(sampler2D t, vec2 uvTop) { return texture2D(t, vec2(uvTop.x, 1.0 - uvTop.y)); }
float msk(vec2 uvTop) { return texture2D(uMask, uvTop).r; }

void main() {
  vec2 px = vec2(vUv.x, 1.0 - vUv.y) * uScreen;
  vec2 uv = (px - uFitOffset) / uFitSize;
  if (uMirror > 0.5) uv.x = 1.0 - uv.x;
  vec3 col = vid(uVideo, uv).rgb;

  if (uInvis > 0.001) {
    float raw = msk(uv);
    float m = smoothstep(0.3, 0.7, raw);
    vec2 wob = vec2(sin(uv.y * 45.0 + uTime * 3.1), cos(uv.x * 38.0 + uTime * 2.6)) * 0.006;
    vec3 bg = vid(uPlate, uv + wob * m).rgb;
    vec3 inv = mix(bg, col, 0.06);                                    // faint ghost of the real image
    float edge = smoothstep(0.12, 0.45, raw) * (1.0 - smoothstep(0.55, 0.9, raw));
    inv += vec3(0.55, 0.85, 1.0) * edge * (0.3 + 0.2 * sin(uTime * 6.0 + uv.y * 30.0));
    col = mix(col, mix(col, inv, max(m, edge)), uInvis);
  }
  gl_FragColor = vec4(col, 1.0);
}
