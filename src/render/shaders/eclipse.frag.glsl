// Eye stage 3 — Eclipse: a near-black iris with a spinning red eight-blade saw whose blades curve
// with the spin, and a glowing ember rim. Original design, drawn entirely here.
uniform float uTime;
uniform float uIntro;
varying vec2 vUv;

void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  if (r > 1.0) discard;
  float k = uIntro * uIntro * (3.0 - 2.0 * uIntro);
  float a = atan(p.y, p.x);

  vec3 col = iris(r, a, vec3(0.16, 0.02, 0.03), vec3(0.05, 0.0, 0.01));
  float spin = uTime * 1.1 + (1.0 - k) * 5.0;
  // Blades: offset grows with radius so they sweep; widest at mid radius, sharp at both ends.
  float o = spoke(a + r * 2.4, 8.0, spin) * r;
  float t = clamp((r - 0.2) / 0.66, 0.0, 1.0);
  float hw = 0.11 * sin(t * 3.14159) * k;
  float blade = fill(max(abs(o) - hw, max(0.2 - r, r - 0.86)));
  vec3 red = mix(vec3(1.0, 0.2, 0.12), vec3(0.75, 0.02, 0.02), t);
  col = mix(col, red, blade);
  col = mix(col, vec3(1.0, 0.35, 0.1), fill(abs(r - 0.2) - 0.018) * k);       // hot inner ring
  col += vec3(1.0, 0.4, 0.08) * smoothstep(0.8, 0.92, r) * smoothstep(1.0, 0.93, r) * (0.6 + 0.4 * sin(uTime * 3.0)) * k;
  col = mix(col, vec3(0.02, 0.0, 0.0), fill(r - 0.12));                        // pupil
  col = finish(col, p, r);
  col += vec3(1.0, 0.7, 0.5) * powerRing(r, uIntro);
  gl_FragColor = vec4(col, smoothstep(1.0, 0.95, r) * smoothstep(0.0, 0.25, uIntro));
}
