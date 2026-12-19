// Moon Eyes: a pale lilac-white iris with faint fibres, no pupil, and a soft inner glow.
// Original design, drawn entirely here.
uniform float uTime;
uniform float uIntro;
varying vec2 vUv;

void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  if (r > 1.0) discard;
  float a = atan(p.y, p.x);
  vec3 col = iris(r, a, vec3(0.98, 0.97, 1.0), vec3(0.74, 0.7, 0.88));
  col = mix(col, vec3(0.97, 0.96, 1.0), 0.45);                                  // washed out, milky
  col += vec3(0.12, 0.1, 0.22) * (0.6 + 0.4 * sin(uTime * 2.0)) * (1.0 - r);
  col = finish(col, p, r);
  col += vec3(1.0) * powerRing(r, uIntro);
  gl_FragColor = vec4(col, smoothstep(1.0, 0.95, r) * smoothstep(0.0, 0.25, uIntro));
}
