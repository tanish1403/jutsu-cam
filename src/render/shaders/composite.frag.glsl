// Draws the camera image cover-fitted to the screen.
// "Top-down" uv: (0,0) is the top-left of the video image.
uniform sampler2D uVideo;
uniform vec2 uScreen;     // screen size in CSS px
uniform vec2 uFitSize;    // cover-fitted video size in CSS px
uniform vec2 uFitOffset;  // its top-left offset in CSS px
uniform float uMirror;    // 1 = mirror horizontally
varying vec2 vUv;

vec4 vid(sampler2D t, vec2 uvTop) { return texture2D(t, vec2(uvTop.x, 1.0 - uvTop.y)); }

void main() {
  vec2 px = vec2(vUv.x, 1.0 - vUv.y) * uScreen;
  vec2 uv = (px - uFitOffset) / uFitSize;
  if (uMirror > 0.5) uv.x = 1.0 - uv.x;
  gl_FragColor = vid(uVideo, uv);
}
