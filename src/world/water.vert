uniform mat4 mirrorMatrix;
varying vec4 mirrorUV;
attribute float depthToBed;
uniform float time, wind;
uniform vec3 leviathan;
varying vec3 point;
varying float depth;
void main() {
  mirrorUV=mirrorMatrix*vec4(position,1.);
  point = (modelMatrix * vec4(position, 1.)).xyz;
  float swell = sin(dot(point.xz, vec2(.83, .54)) + time * 1.6)
              + sin(dot(point.xz, vec2(-.32, 1.2)) - time * 1.1);
  point.y += swell * (.012 + wind * .025);
  float d=distance(point.xz,leviathan.xy);
  point.y+=leviathan.z*.24*sin(d*1.6-time*3.)*exp(-d*.09);
  depth = depthToBed + point.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(point, 1.);
}
