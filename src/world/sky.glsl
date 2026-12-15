varying vec3 ray;
uniform vec3 sun, horizon;
uniform float day, twilight, time, drift, rain, storm, flash;

float hash(vec2 p) {
  vec3 q = fract(p.xyx * vec3(.1031, .1030, .0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
             mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
}

float clouds(vec2 p) {
  mat2 turn = mat2(1.65, 1.25, -1.25, 1.65);
  return .54 * noise(p) + .27 * noise(turn * p)
       + .13 * noise(turn * turn * p + time * .015)
       + .06 * noise(turn * turn * turn * p);
}

void main() {
  vec3 dir = normalize(ray);
  float elevation = max(0., dir.y);
  vec3 top = mix(vec3(.008, .014, .060), vec3(.045, .34, .74), day);
  top = mix(top, vec3(.12, .105, .31), twilight * .85);
  top = mix(top, vec3(.16, .245, .32) * (.12 + .88 * day), rain);
  float sunDot = dot(dir, sun);
  float glow = pow(max(0., sunDot), 6.);
  vec3 sky = mix(horizon, top, 1. - exp(-3.25 * elevation));
  sky += twilight * glow * vec3(.85, .21, .055) * (1. - rain);

  // Stereographic coordinates keep the stars continuous around the horizon.
  vec2 uv = 180. * dir.xz / (1. + elevation);
  float seed = hash(floor(uv));
  float star = 1. - smoothstep(.01, .19, length(fract(uv) - .5));
  sky += star * smoothstep(.955, 1., seed) * (.7 + .3 * sin(time * 2.2 + seed * 812.))
       * pow(1. - day, 2.) * smoothstep(.02, .24, elevation);

  float disk = smoothstep(.99895, .99918, abs(sunDot));
  vec3 light = sunDot > 0. ? mix(vec3(1., .96, .73), vec3(1., .63, .24), twilight)
                           : vec3(.72, .88, 1.);
  sky += light * (.31 * pow(abs(sunDot), 45.) + .49 * pow(abs(sunDot), 380.));
  sky = mix(sky, light * 1.4, disk);

  if (elevation > .015) {
    vec2 p = dir.xz / (elevation + .09) * vec2(1.42, 1.92);
    p += cameraPosition.xz * .009 - vec2(drift, drift * .24);
    float density = clouds(p) + rain * .28;
    float cover = smoothstep(.49, .59, density) * smoothstep(.015, .14, elevation);
    vec3 base = mix(vec3(.027, .046, .10), vec3(.48, .68, .83), day);
    base = mix(base, vec3(.58, .24, .23), twilight * (.5 + .5 * glow));
    vec3 cloud = mix(base, mix(vec3(.08, .12, .22), vec3(1.), day),
                     1. - smoothstep(.55, .72, density));
    cloud += light * (1. - smoothstep(.53, .61, density)) * glow;
    cloud = mix(cloud, base * (.48 - .25 * storm), rain) + flash * .45;
    sky = mix(sky, cloud, cover);
  }
  gl_FragColor = vec4(mix(horizon, sky, smoothstep(0., .055, elevation)), 1.);
  #include <colorspace_fragment>
}
