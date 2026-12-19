// Eye stage 4 — Storm: a deep blue iris with bright lightning arcs that strike out from the pupil
// and an electric rim. Original design, drawn entirely here.
uniform float uTime;
uniform float uIntro;
varying vec2 vUv;

void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  if (r > 1.0) discard;
  float k = uIntro * uIntro * (3.0 - 2.0 * uIntro);
  float a = atan(p.y, p.x);

  vec3 col = iris(r, a, vec3(0.35, 0.65, 1.0), vec3(0.04, 0.12, 0.38));
  // Six jagged arcs that re-strike about every 0.2 s.
  float strike = floor(uTime * 5.0);
  float glow = 0.0;
  float core = 0.0;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float base = fi * 1.0472 + hash21(vec2(fi, strike)) * 0.8;
    float jag = (vnoise(vec2(r * 12.0 + fi * 7.0, strike)) - 0.5) * 0.6;
    float d = abs(spoke(a - jag, 1.0, base)) * r;
    float reach = step(r, 0.25 + 0.65 * k) * smoothstep(0.12, 0.2, r);
    core = max(core, fill(d - 0.008) * reach);
    glow = max(glow, exp(-d * 40.0) * reach);
  }
  col += vec3(0.3, 0.7, 1.0) * glow * 0.8 * k;
  col = mix(col, vec3(0.95, 0.98, 1.0), core * k);
  col += vec3(0.3, 0.75, 1.0) * smoothstep(0.78, 0.9, r) * smoothstep(1.0, 0.92, r) * (0.7 + 0.3 * vnoise(vec2(uTime * 20.0, 0.0))) * k;
  col = mix(col, vec3(0.0, 0.02, 0.06), fill(r - 0.13));                       // pupil
  col = finish(col, p, r);
  col += vec3(0.8, 0.9, 1.0) * powerRing(r, uIntro);
  gl_FragColor = vec4(col, smoothstep(1.0, 0.95, r) * smoothstep(0.0, 0.25, uIntro));
}
