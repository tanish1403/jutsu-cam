// Ember Eyes: a molten-gold iris with a slowly turning six-ray starburst, drifting sparks
// and a narrow slit pupil. Original design, drawn entirely here.
uniform float uTime;   // seconds
uniform float uIntro;  // 0 → 1 over the first 0.6 s
varying vec2 vUv;
#define PI 3.14159265

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  if (r > 1.0) discard;
  float intro = uIntro * uIntro * (3.0 - 2.0 * uIntro);
  float a = atan(p.y, p.x);

  // Molten gradient: bright gold core to deep amber rim.
  vec3 col = mix(vec3(1.0, 0.78, 0.25), vec3(0.75, 0.28, 0.02), smoothstep(0.2, 0.95, r));

  // Six soft rays that sweep in on activation, then turn slowly.
  float spin = uTime * 0.35 - (1.0 - intro) * 4.0;
  float rays = pow(0.5 + 0.5 * cos(6.0 * (a - spin)), 6.0) * smoothstep(0.95, 0.3, r) * smoothstep(0.12, 0.3, r);
  col += vec3(1.0, 0.9, 0.55) * rays * 0.55 * intro;

  // Sparks: cells in polar space that flicker.
  vec2 cell = vec2(floor(a * 6.0 / PI), floor(r * 9.0 - uTime * 1.5));
  float spark = step(0.86, hash(cell)) * (0.5 + 0.5 * sin(uTime * 9.0 + hash(cell + 3.0) * 20.0));
  col += vec3(1.0, 0.55, 0.1) * spark * 0.35 * smoothstep(0.3, 0.6, r) * intro;

  // Dark burnt rim.
  col = mix(col, vec3(0.12, 0.03, 0.0), smoothstep(0.86, 0.98, r));

  // Narrow vertical slit pupil that opens from a dot.
  vec2 q = p / vec2(0.07 + 0.05 * (1.0 - intro), 0.42 * intro + 0.12);
  float pupil = 1.0 - smoothstep(0.9, 1.05, length(q));
  col = mix(col, vec3(0.03, 0.0, 0.0), pupil);

  col += vec3(0.35) * (1.0 - smoothstep(0.0, 0.12, length(p - vec2(-0.3, 0.35))));  // highlight
  gl_FragColor = vec4(col, smoothstep(1.0, 0.94, r) * smoothstep(0.0, 0.25, uIntro));
}
