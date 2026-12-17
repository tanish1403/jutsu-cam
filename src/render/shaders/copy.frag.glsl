uniform sampler2D uSrc;
uniform float uFlipY; // 1 when the source stores its top row at v=0 (e.g. mask textures)
varying vec2 vUv;
void main() {
  gl_FragColor = texture2D(uSrc, uFlipY > 0.5 ? vec2(vUv.x, 1.0 - vUv.y) : vUv);
}
