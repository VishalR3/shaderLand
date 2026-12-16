varying vec3 ray;
uniform float bloodMoon, aurora, fracture, shower;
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

  if (bloodMoon > .5) sky *= vec3(2.6,.27,.44);
  float disk = smoothstep(.99895 - .007 * bloodMoon, .99918 - .007 * bloodMoon, abs(sunDot));
  vec3 light = sunDot > 0. ? mix(vec3(1., .96, .73), vec3(1., .63, .24), twilight)
                           : vec3(.72, .88, 1.);
  light = mix(light, vec3(1., .037, .012),bloodMoon);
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
    sky = mix(sky, cloud, cover * (1. - .74 * max(bloodMoon,aurora)));
    if (shower > .5) {
      // Stagger high-altitude streaks around the entire dome.
      float azimuth = atan(dir.z, dir.x);
      for (int i = 0; i < 7; i++) {
        float clock = time * .71 + float(i) * 1.613;
        float age = fract(clock);
        float angle = float(i) * .898 + .48 * hash(vec2(floor(clock),1.)) - age * .55;
        float dx = sin(azimuth - angle);
        float dy = elevation - .65 + age * .62;
        float across = abs(dx - dy * .887);
        float trail = smoothstep(-.007,.0,dy) * exp(-max(dy,0.) * 13.);
        sky += vec3(1.8,1.12,.51) * trail * exp(-across * 340.)
             * smoothstep(.0,.1,age) * (1. - smoothstep(.76,1.,age));
      }
    }
    if (aurora > .5 || fracture > .5) {
      // Sample on a cylinder so the light curtains join across the sky seam.
      vec2 arc = normalize(dir.xz + vec2(.00001));
      for (int i = 0; i < 3; i++) {
        float j = float(i);
        float offset = noise(arc * 3. + time*.06 + j * 18.);
        float y = elevation - .035 - .12*j - .14*offset;
        float curtain = smoothstep(-.02,.025,y) * exp(-max(y,0.)*9.);
        float ridges = .45 + .55 * noise(arc * 154. + offset + time * .38);
        vec3 tint = mix(vec3(.03,.98,.52),vec3(.62,.18,.98),max(fracture,offset));
        sky += tint * curtain * ridges;
      }
    }
  }
  gl_FragColor = vec4(mix(horizon, sky, smoothstep(0., .055, elevation)), 1.);
  #include <colorspace_fragment>
}
