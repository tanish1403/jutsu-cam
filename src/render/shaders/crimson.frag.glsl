// Crimson Bloom (eye stage 2): a deep red iris with a slowly turning four-petal flower and a dark pupil.
// Original design, drawn entirely here.
uniform float uTime;
uniform float uIntro;
varying vec2 vUv;

void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  if (r > 1.0) discard;
  float intro = uIntro * uIntro * (3.0 - 2.0 * uIntro);
  float a = atan(p.y, p.x);

  vec3 col = mix(vec3(0.85, 0.08, 0.1), vec3(0.35, 0.0, 0.03), smoothstep(0.15, 0.95, r));

  // Four petals (rose curve r = |cos 2a|) that unfold on activation and turn slowly.
  float spin = uTime * 0.4 + (1.0 - intro) * 2.0;
  float petal = abs(cos(2.0 * (a - spin))) * (0.85 * intro);
  float inPetal = smoothstep(petal + 0.02, petal - 0.04, r) * smoothstep(0.16, 0.24, r);
  float edge = smoothstep(0.05, 0.0, abs(r - petal)) * step(0.2, r);
  col = mix(col, vec3(0.08, 0.0, 0.02), inPetal * 0.85);
  col += vec3(1.0, 0.35, 0.3) * edge * 0.6;

  col = mix(col, vec3(0.1, 0.0, 0.0), smoothstep(0.88, 0.98, r));                   // dark rim
  col = mix(vec3(0.02, 0.0, 0.0), col, smoothstep(0.13, 0.17, r));                   // pupil
  col += vec3(0.3) * (1.0 - smoothstep(0.0, 0.12, length(p - vec2(-0.3, 0.35))));   // highlight
  col += vec3(1.0, 0.9, 0.85) * (1.0 - uIntro) * exp(-pow((r - uIntro) * 7.0, 2.0)); // step-up flash ring
  gl_FragColor = vec4(col, smoothstep(1.0, 0.94, r) * smoothstep(0.0, 0.25, uIntro));
}
