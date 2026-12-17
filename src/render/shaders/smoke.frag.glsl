varying float vAlpha;
varying float vSeed;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float r = length(p);
  if (r > 1.0) discard;
  float a = atan(p.y, p.x);
  float puff = 1.0 - smoothstep(0.55 + 0.15 * sin(a * 5.0 + vSeed * 6.28), 1.0, r);
  vec3 col = mix(vec3(0.97), vec3(0.78, 0.78, 0.82), r);
  gl_FragColor = vec4(col, puff * vAlpha * 0.85);
}
