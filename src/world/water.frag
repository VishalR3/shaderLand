uniform sampler2D mirror;
uniform bool reflecting;
varying vec4 mirrorUV;
uniform vec3 sun, haze, swimmer, leviathan;
uniform float snow;
uniform float time, wind, daylight, rain, wake, nearFog, farFog;
varying vec3 point;
varying float depth;

float hash(vec2 p) {
  vec3 h = fract(p.xyx * vec3(.1031,.1030,.0973));
  h += dot(h, h.yzx + 33.33);
  return fract((h.x+h.y)*h.z);
}
void main() {
  vec2 p = point.xz;
  vec3 view = normalize(cameraPosition - point);
  float dist = length(cameraPosition - point);
  float t = time * (1. + wind * .45);
  vec2 wave = vec2(sin(p.x * 2. + p.y * .8 + t), cos(p.y * 3. + t * 1.3));
  wave += .65 * sin(p.yx * vec2(8.,5.) + wave.yx + t * 1.8);
  wave += .28 * cos(p * 17. + wave * 2. - t * 2.);
  vec2 offset = p - swimmer.xz;
  float r = length(offset);
  float ripple = wake * exp(-r * .75) * sin(r * 13. - time * 7.);
  wave += offset / max(.01, r) * ripple * 4.;
  vec2 cell = p * 2.4;
  float phase = fract(hash(floor(cell)) + time * 1.65);
  float ring = length(fract(cell) - .5) - phase * .48;
  float drops = rain * (1.-phase) * (1.-smoothstep(.0,.06,abs(ring)));
  vec2 tail=p-leviathan.xy;
  wave+=leviathan.z*tail/max(.01,length(tail))*sin(length(tail)*1.6-time*3.)*5.*exp(-.08*length(tail));
  vec3 n = normalize(vec3(wave.x, 20. - wind * 10., wave.y + drops * 4.));
  vec3 sky = reflect(-view,n);
  float fresnel = pow(1.-clamp(dot(view,n),0.,1.), 3.);
  vec3 lake = mix(vec3(.09,.51,.40),vec3(.003,.112,.19),smoothstep(.0,1.6,depth));
  lake *= (.085 + .92 * daylight) * (1. - .45 * rain);
  vec3 color = mix(lake, haze, .025 + .49 * fresnel);
  if(reflecting){
    vec2 uv=mirrorUV.xy/mirrorUV.w+n.xz*.045;
    color=mix(color,texture2D(mirror,clamp(uv,.002,.998)).rgb,.13+.48*fresnel);
  }
  float shine = max(0.,dot(sky, sun.y > 0. ? sun : -sun));
  color += (pow(shine,240.) * 2. + pow(shine,20.) * .15)
    * mix(vec3(.25,.44,.7),vec3(1.,.83,.54),daylight) * (1. - rain);
  float foam = 1.-smoothstep(.015,.095,depth + wave.x * .025);
  color += (.45 * foam + .25 * drops + .22 * max(ripple,0.)) * haze;
  float frost=snow>1.5?1.:smoothstep(.54,.74,-sin(p.y*.016+.21*sin(p.x*.04)))*smoothstep(.64,.72,snow);
  float cracks=smoothstep(.96,1.,cos(p.x*3.+sin(p.y*2.)+sin(p.y+p.x*4.)));
  color=mix(color,vec3(.37,.72,.92)*(.1+daylight*.65)+cracks*.13,frost*.87);
  gl_FragColor = vec4(color, 1.);
  #include <tonemapping_fragment>
  gl_FragColor.rgb = mix(gl_FragColor.rgb, haze, smoothstep(nearFog, farFog, dist));
  #include <colorspace_fragment>
}
