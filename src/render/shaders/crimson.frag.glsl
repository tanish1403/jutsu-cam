// Eye stage 2 — Crimson Bloom: a red iris with a black four-petal flower whose petals carry thin red
// veins, inside a black ring. Original design, drawn entirely here.
uniform float uTime;
uniform float uIntro;
varying vec2 vUv;

void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  if (r > 1.0) discard;
  float k = uIntro * uIntro * (3.0 - 2.0 * uIntro);
  float a = atan(p.y, p.x);
  vec3 ink = vec3(0.03, 0.0, 0.0);

  vec3 col = iris(r, a, vec3(0.95, 0.1, 0.08), vec3(0.45, 0.0, 0.03));
  float spin = uTime * 0.4 + (1.0 - k) * 2.5;
  float c = abs(cos(2.0 * (a - spin)));
  float petalR = (0.2 + 0.62 * pow(c, 0.7)) * k;
  float petal = fill(r - petalR);
  col = mix(col, ink, petal);
  // A thin red vein down the middle of each petal.
  float o = spoke(a, 4.0, spin) * r;
  col = mix(col, vec3(0.9, 0.08, 0.05), fill(abs(o) - 0.018) * step(0.24, r) * fill(r - petalR + 0.05) * petal);
  col = mix(col, ink, fill(abs(r - 0.86) - 0.035) * k);                        // outer ring
  col = mix(col, vec3(0.85, 0.06, 0.04), fill(r - 0.17));                      // red heart
  col = mix(col, ink, fill(r - 0.09));                                          // pupil
  col = finish(col, p, r);
  col += vec3(1.0, 0.6, 0.5) * powerRing(r, uIntro);
  gl_FragColor = vec4(col, smoothstep(1.0, 0.95, r) * smoothstep(0.0, 0.25, uIntro));
}
