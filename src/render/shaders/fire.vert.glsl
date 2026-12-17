attribute float aSize;
attribute float aLife;   // 0 (just born) → 1 (dead)
attribute float aSeed;
varying float vLife;
varying float vSeed;
uniform float uPixelRatio;
void main() {
  vLife = aLife;
  vSeed = aSeed;
  gl_PointSize = aSize * uPixelRatio;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
