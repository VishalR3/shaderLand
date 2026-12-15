attribute float depthToBed;
uniform float time, wind;
varying vec3 point;
varying float depth;
void main() {
  point = (modelMatrix * vec4(position, 1.)).xyz;
  float swell = sin(dot(point.xz, vec2(.83, .54)) + time * 1.6)
              + sin(dot(point.xz, vec2(-.32, 1.2)) - time * 1.1);
  point.y += swell * (.012 + wind * .025);
  depth = depthToBed + point.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(point, 1.);
}
