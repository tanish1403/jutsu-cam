// One fire particle: a soft, ragged blob whose colour cools from white-yellow to orange to dark red.
varying float vLife;
varying float vSeed;
void main() {
  if (vLife >= 1.0) discard;
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float r = length(p);
  if (r > 1.0) discard;
  float a = atan(p.y, p.x);
  float edge = 0.6 + 0.2 * sin(a * 4.0 + vSeed * 6.28 + vLife * 8.0);
  float blob = 1.0 - smoothstep(edge * 0.5, edge, r);
  vec3 hot = vec3(1.0, 0.95, 0.7);
  vec3 mid = vec3(1.0, 0.5, 0.08);
  vec3 cool = vec3(0.45, 0.06, 0.02);
  vec3 col = vLife < 0.3 ? mix(hot, mid, vLife / 0.3) : mix(mid, cool, (vLife - 0.3) / 0.7);
  float alpha = 0.45 * blob * (1.0 - vLife) * smoothstep(0.0, 0.08, vLife + 0.02); // dim: many overlap additively
  // Additive: output premultiplied colour.
  gl_FragColor = vec4(col * alpha, alpha);
}
