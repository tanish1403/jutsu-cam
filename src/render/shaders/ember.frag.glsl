// Eye stage 1 — Ember: a glowing red iris, a black ring, and four black needles that turn slowly
// toward the pupil. Original design, drawn entirely here.
uniform float uTime;
uniform float uIntro;
varying vec2 vUv;

void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  if (r > 1.0) discard;
  float k = uIntro * uIntro * (3.0 - 2.0 * uIntro);
  float a = atan(p.y, p.x);

  vec3 col = iris(r, a, vec3(1.0, 0.16, 0.1), vec3(0.5, 0.0, 0.03));
  vec3 ink = vec3(0.03, 0.0, 0.0);
  col = mix(col, ink, fill(abs(r - 0.62) - 0.045) * k);                       // ring

  // Needles: wide at the ring, sharp near the pupil.
  float o = spoke(a, 4.0, uTime * 0.5 + (1.0 - k) * 3.0) * r;
  float hw = 0.13 * clamp((r - 0.28) / 0.34, 0.0, 1.0);
  col = mix(col, ink, fill(max(abs(o) - hw, max(0.28 - r, r - 0.64))) * k);

  col = mix(col, ink, fill(r - 0.15 - 0.03 * k));                             // pupil
  col = finish(col, p, r);
  col += vec3(1.0, 0.6, 0.5) * powerRing(r, uIntro);
  gl_FragColor = vec4(col, smoothstep(1.0, 0.95, r) * smoothstep(0.0, 0.25, uIntro));
}
