// Storm Eyes: an icy blue iris with lightning arcs that crackle outward from the pupil
// and an electric glow at the rim. Original design, drawn entirely here.
uniform float uTime;
uniform float uIntro;
varying vec2 vUv;
#define PI 3.14159265

float hash(float n) { return fract(sin(n) * 43758.5453); }
float noise(float x) { float i = floor(x); float f = fract(x); return mix(hash(i), hash(i + 1.0), f * f * (3.0 - 2.0 * f)); }

void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  if (r > 1.0) discard;
  float intro = uIntro * uIntro * (3.0 - 2.0 * uIntro);
  float a = atan(p.y, p.x);

  vec3 col = mix(vec3(0.75, 0.93, 1.0), vec3(0.1, 0.35, 0.75), smoothstep(0.1, 0.95, r));

  // Five jagged arcs; each re-strikes about every 0.25 s and reaches further as the eye activates.
  float strike = floor(uTime * 4.0);
  float bolts = 0.0;
  for (int k = 0; k < 5; k++) {
    float fk = float(k);
    float base = fk * 2.0 * PI / 5.0 + hash(fk + strike * 7.0) * 1.2;
    float jag = (noise(r * 14.0 + fk * 13.0 + strike * 3.0) - 0.5) * 0.5;
    float da = abs(mod(a - base - jag + PI, 2.0 * PI) - PI);
    float reach = 0.2 + 0.7 * intro;
    bolts = max(bolts, (1.0 - smoothstep(0.02, 0.07, da * r)) * step(r, reach) * smoothstep(0.1, 0.18, r));
  }
  col = mix(col, vec3(1.0), bolts * intro);

  // Electric rim glow that flickers.
  float flick = 0.75 + 0.25 * noise(uTime * 20.0);
  col = mix(col, vec3(0.02, 0.05, 0.15), smoothstep(0.88, 0.98, r));
  col += vec3(0.3, 0.7, 1.0) * smoothstep(0.7, 0.9, r) * (1.0 - smoothstep(0.9, 0.98, r)) * flick * intro;

  col = mix(vec3(0.0, 0.02, 0.06), col, smoothstep(0.1, 0.13, r));                   // pupil
  col += vec3(0.3) * (1.0 - smoothstep(0.0, 0.12, length(p - vec2(-0.3, 0.35))));   // highlight
  gl_FragColor = vec4(col, smoothstep(1.0, 0.94, r) * smoothstep(0.0, 0.25, uIntro));
}
