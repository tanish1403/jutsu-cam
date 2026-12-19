// Shared by every eye shader (prepended in eyes.ts): realistic iris texture, crisp shapes and the wet-eye finish.
float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y);
}
// A filled shape from a signed distance (negative inside), anti-aliased to about one pixel.
float fill(float d) { float w = max(fwidth(d), 1e-4); return 1.0 - smoothstep(-w, w, d); }
// Real-looking iris: radial fibres and a collarette ring, shading from `inner` to `outer`.
vec3 iris(float r, float a, vec3 inner, vec3 outer) {
  vec3 col = mix(inner, outer, smoothstep(0.15, 0.95, r));
  float fib = vnoise(vec2(a * 12.0, r * 2.5)) * 0.55 + vnoise(vec2(a * 38.0, r * 7.0)) * 0.45;
  col *= 0.72 + 0.56 * fib;
  col *= 1.0 - 0.3 * (1.0 - smoothstep(0.0, 0.05, abs(r - 0.4)));
  return col;
}
// Dark limbal edge, shadow from the upper lid, and two wet highlights.
vec3 finish(vec3 col, vec2 p, float r) {
  col *= mix(1.0, 0.3, smoothstep(0.78, 1.0, r));
  col *= 1.0 - 0.3 * smoothstep(0.1, 1.0, -p.y);  // +y is down on screen
  col = mix(col, vec3(1.0), 0.85 * fill(length(p - vec2(-0.33, -0.36)) - 0.1));
  col = mix(col, vec3(1.0), 0.45 * fill(length(p - vec2(0.3, 0.32)) - 0.04));
  return col;
}
// A bright ring sweeping outward while a stage powers up (k: 0 → 1).
float powerRing(float r, float k) { return (1.0 - k) * exp(-pow((r - k) * 7.0, 2.0)); }
// Angle offset from the nearest of `n` evenly spaced spokes, starting at `start`.
float spoke(float a, float n, float start) { float s = 6.2831853 / n; return mod(a - start + s * 0.5, s) - s * 0.5; }
