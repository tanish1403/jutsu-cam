// Eclipse (eye stage 3): a black iris with a spinning ring of eight red blades and a glowing orange rim.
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

  vec3 col = vec3(0.04, 0.01, 0.02);

  // Eight curved blades: angle offset grows with radius so they sweep like a pinwheel.
  float spin = uTime * 1.2 + (1.0 - intro) * 5.0;
  float blade = pow(abs(cos(4.0 * (a - spin) + r * 3.0)), 8.0);
  float band = smoothstep(0.3, 0.38, r) * smoothstep(0.82, 0.74, r);
  col = mix(col, vec3(0.95, 0.1, 0.08), blade * band * intro);

  // Glowing orange rim.
  float rim = smoothstep(0.78, 0.9, r) * smoothstep(1.0, 0.92, r);
  col += vec3(1.0, 0.45, 0.1) * rim * (0.7 + 0.3 * sin(uTime * 3.0)) * intro;

  col = mix(vec3(0.6, 0.05, 0.05), col, smoothstep(0.08, 0.12, r));                 // small red core
  col += vec3(0.25) * (1.0 - smoothstep(0.0, 0.1, length(p - vec2(-0.3, 0.35))));   // highlight
  col += vec3(1.0, 0.8, 0.7) * (1.0 - uIntro) * exp(-pow((r - uIntro) * 7.0, 2.0)); // step-up flash ring
  gl_FragColor = vec4(col, smoothstep(1.0, 0.94, r) * smoothstep(0.0, 0.25, uIntro));
}
