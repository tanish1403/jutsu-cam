// Procedural pale-purple eye with concentric rings that ripple outward on activation.
uniform float uTime;
uniform float uIntro;
varying vec2 vUv;

void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  if (r > 1.0) discard;
  vec3 base = mix(vec3(0.80, 0.74, 0.90), vec3(0.58, 0.48, 0.74), smoothstep(0.0, 1.0, r));
  vec3 ringCol = vec3(0.22, 0.12, 0.36);
  float rings = 0.0;
  for (int i = 1; i <= 6; i++) {
    float rr = float(i) * 0.155 * uIntro;
    rings = max(rings, 1.0 - smoothstep(0.01, 0.028, abs(r - rr)));
  }
  vec3 col = mix(base, ringCol, rings);
  col = mix(ringCol * 0.6, col, smoothstep(0.07, 0.1, r));                          // pupil
  col = mix(col, ringCol * 0.5, smoothstep(0.9, 0.99, r));                          // rim
  col += vec3(0.25) * (1.0 - smoothstep(0.0, 0.12, length(p - vec2(-0.3, 0.35))));
  gl_FragColor = vec4(col, smoothstep(1.0, 0.94, r) * smoothstep(0.0, 0.25, uIntro));
}
