// Procedural red eye with three tomoe that spin in, then turn slowly.
uniform float uTime;   // seconds
uniform float uIntro;  // 0 → 1 over the first 0.6 s
varying vec2 vUv;
#define PI 3.14159265

float tomoe(vec2 p, float ang) {
  float ringR = 0.55;
  vec2 c = ringR * vec2(cos(ang), sin(ang));
  float head = 1.0 - smoothstep(0.11, 0.135, length(p - c));
  float a = atan(p.y, p.x);
  float da = mod(a - ang + PI, 2.0 * PI) - PI;          // angle behind the head
  float t = clamp(-da / 0.75, 0.0, 1.0);                 // 0 at head, 1 at tail tip
  float tailR = ringR + 0.1 * t;                          // tail curves outward
  float thick = 0.1 * (1.0 - t);
  float tail = (da < 0.0 && da > -0.75) ? 1.0 - smoothstep(thick * 0.7, thick, abs(length(p) - tailR)) : 0.0;
  return max(head, tail);
}

void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  if (r > 1.0) discard;
  vec3 col = mix(vec3(0.82, 0.02, 0.1), vec3(0.42, 0.0, 0.04), smoothstep(0.35, 1.0, r));
  col = mix(col, vec3(0.05, 0.0, 0.0), smoothstep(0.88, 0.98, r));                 // dark rim
  float intro = uIntro * uIntro * (3.0 - 2.0 * uIntro);
  col = mix(col, vec3(0.0), (1.0 - smoothstep(0.012, 0.03, abs(r - 0.55))) * intro); // inner ring
  float spin = uTime * 0.5 + (1.0 - intro) * 7.0;
  float tm = 0.0;
  for (int k = 0; k < 3; k++) tm = max(tm, tomoe(p / max(intro, 0.001), spin + float(k) * 2.0 * PI / 3.0));
  col = mix(col, vec3(0.0), tm * intro);
  col = mix(vec3(0.0), col, smoothstep(0.15, 0.19, r));                             // pupil
  col += vec3(0.35) * (1.0 - smoothstep(0.0, 0.12, length(p - vec2(-0.3, 0.35))));  // highlight
  gl_FragColor = vec4(col, smoothstep(1.0, 0.94, r) * smoothstep(0.0, 0.25, uIntro));
}
