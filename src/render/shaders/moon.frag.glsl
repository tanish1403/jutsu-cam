// Moon Eyes: a pale lilac-white iris with faint radial streaks, no pupil, and a soft glow.
// Original design, drawn entirely here.
uniform float uTime;
uniform float uIntro;
varying vec2 vUv;

float hash(float n) { return fract(sin(n) * 43758.5453); }

void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  if (r > 1.0) discard;
  float intro = uIntro * uIntro * (3.0 - 2.0 * uIntro);
  float a = atan(p.y, p.x);

  vec3 col = mix(vec3(0.97, 0.96, 1.0), vec3(0.78, 0.74, 0.9), smoothstep(0.0, 0.95, r));
  float streak = hash(floor((a + 3.1416) * 18.0));
  col -= vec3(0.06, 0.07, 0.03) * streak * smoothstep(0.2, 0.9, r);
  col += vec3(0.15, 0.12, 0.25) * (0.6 + 0.4 * sin(uTime * 2.0)) * (1.0 - r);    // soft inner glow
  col = mix(col, vec3(0.55, 0.5, 0.7), smoothstep(0.9, 1.0, r));                  // faint rim
  col += vec3(1.0) * (1.0 - uIntro) * exp(-pow((r - uIntro) * 7.0, 2.0));         // flash ring
  gl_FragColor = vec4(col, smoothstep(1.0, 0.94, r) * smoothstep(0.0, 0.25, uIntro) * (0.6 + 0.4 * intro));
}
