// Moon Eyes veins: a faint branching network on the skin around the eye, fading outward.
// The quad is 2.6× the iris; the iris itself sits in the middle (r < 0.38) and is left clear.
uniform float uTime;
uniform float uIntro;
varying vec2 vUv;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}

void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  if (r > 1.0) discard;
  // Ridges of warped noise make thin, branching lines.
  vec2 q = p * 4.0 + vec2(vnoise(p * 3.0), vnoise(p * 3.0 + 7.0)) * 1.5;
  float n = vnoise(q) * 0.65 + vnoise(q * 2.3) * 0.35;
  float line = 1.0 - smoothstep(0.0, 0.06, abs(n - 0.5));
  float ring = smoothstep(0.38, 0.5, r) * smoothstep(1.0, 0.6, r);
  float a = line * ring * 0.35 * smoothstep(0.0, 1.0, uIntro) * (0.85 + 0.15 * sin(uTime * 2.5));
  gl_FragColor = vec4(vec3(0.35, 0.28, 0.42), a);
}
