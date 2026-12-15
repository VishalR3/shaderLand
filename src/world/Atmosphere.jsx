import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { AdditiveBlending, BackSide, Color, DoubleSide, MathUtils, Vector3 } from "three";
import { height } from "./terrain";
import skyShader from "./sky.glsl?raw";

const skyVertex = `
  varying vec3 ray;
  void main() {
    ray = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }
`;

const night = new Color("#253869");
const noon = new Color("#c2e5ed");
const dusk = new Color("#ffaf78");
const overcast = new Color("#9eb6c9");
const moonlight = new Color("#91afff");
const sunlight = new Color("#fff3d6");

const drops = 1350;
const flies = 130;
const birds = 11;
const { sin, cos } = Math;
const wrap = (p, size) => p - size * Math.floor(p / size + 0.5);

// Wrap a deterministic field of raindrops around the lens. Integrating wind
// separately keeps gusts from teleporting drops as the weather changes.
function updateRain(lines, world, camera, drift) {
  lines.visible = world.rain > 0.01;
  if (!lines.visible) return;
  const { x, y, z } = camera.position;
  const positions = lines.geometry.attributes.position;
  for (let i = 0; i < drops; i++) {
    const dx = wrap(i * 41.341 + drift * 220 - x, 24);
    const dz = wrap(i * 14.891 + drift * 52.8 - z, 24);
    const dy = wrap(i * 8.176 - world.time * (14 + i % 5) - y, 16);
    positions.setXYZ(2 * i, dx, dy, dz);
    positions.setXYZ(2 * i + 1, dx - world.wind * .19, dy + .34, dz - world.wind * .046);
  }
  lines.position.copy(camera.position);
  lines.material.opacity = world.rain * .32;
  positions.needsUpdate = true;
}

function updateFlies(points, world) {
  const strength = (1 - world.day) * (1 - world.rain);
  points.visible = strength > .005;
  if (!points.visible) return;
  const positions = points.geometry.attributes.position;
  const { x, z } = world.player;
  const t = world.time;
  for (let i = 0; i < flies; i++) {
    const px = x + wrap(i * 18.235 + sin(t * .65 + i) - x, 28);
    const pz = z + wrap(i * 8.989 + cos(t * .41 + i * 3) - z, 28);
    const py = Math.max(height(px, pz), 0) + 1.3 + .72 * cos(i + t * .93);
    positions.setXYZ(i, px, py, pz);
  }
  positions.needsUpdate = true;
  points.material.uniforms.strength.value = strength;
  points.material.uniforms.time.value = t;
}

// A small flock on a banked, elliptical flight path with hinged wings.
function updateBirds(flock, world) {
  const t = world.time;
  const positions = flock.geometry.attributes.position;
  flock.material.opacity = world.day * (1 - world.rain);
  flock.visible = flock.material.opacity > .005;
  if (!flock.visible) return;
  flock.position.set(world.player.x, 0, world.player.z);
  for (let i = 0; i < birds; i++) {
    const a = t * .14 + i * .043 - .23;
    const x = 36 * sin(a), z = -(40 + 3.6 * sin(8 * i)) * cos(a);
    const y = 10 + sin(31 * i) * 1.4 + sin(t + i);
    const flap = sin(t * 8 + i * 3) * .31;
    for (let j = 0; j < 2; j++) {
      const k = 6 * i + 3 * j;
      const span = (j === 0 ? .49 : -.49) * (1 - Math.abs(flap));
      positions.setXYZ(k, x + .22 * cos(a), y, z + .22 * sin(a));
      positions.setXYZ(k + 1, x - .2 * cos(a), y, z - .2 * sin(a));
      positions.setXYZ(k + 2, x - span * sin(a), y + flap + .12, z + span * cos(a));
    }
  }
  positions.needsUpdate = true;
}

export default function Atmosphere({ world }) {
  const sky = useRef(), key = useRef(), fill = useRef();
  const rain = useRef(), insects = useRef(), flock = useRef();
  const drift = useRef(0);
  const uniforms = useMemo(() => ({
    sun: { value: new Vector3() },
    horizon: { value: new Color() },
    day: { value: 1 }, twilight: { value: 0 },
    time: { value: 0 }, drift: { value: 0 },
    rain: { value: 0 }, storm: { value: 0 }, flash: { value: 0 },
  }), []);
  const buffers = useMemo(() => ({
    rain: new Float32Array(drops * 6),
    flies: new Float32Array(flies * 3),
    flock: new Float32Array(birds * 18),
  }), []);

  useFrame(({ camera, scene }, delta) => {
    const { day, wind, time, sun, storm } = world;
    const twilight = 1 - MathUtils.smoothstep(Math.abs(sun.y), .015, .32);
    const flash = storm * Math.exp(-5 * (time % 9.7));
    const fog = scene.fog;
    fog.near = 32 - world.rain * 20;
    fog.far = 108 - world.rain * 32 - storm * 20;
    fog.color.copy(night).lerp(noon, day).lerp(dusk, twilight * .87);
    fog.color.lerp(overcast, world.rain * (.28 + .72 * day))
      .multiplyScalar(1 - storm * .37 + flash * .75);

    key.current.position.copy(sun).multiplyScalar(sun.y < 0 ? -1 : 1);
    key.current.color.copy(moonlight).lerp(sunlight, day).lerp(dusk, twilight);
    key.current.intensity = (.46 + 2.1 * day) * (1 - world.rain * .8) * (1 - twilight * .58);
    fill.current.color.copy(moonlight).lerp(noon, day);
    fill.current.intensity = .54 + 1.25 * day - .31 * storm + flash * 2;

    if(world.mode==="play")drift.current += Math.min(delta, .1) * (.005 + wind * .034);
    sky.current.position.copy(camera.position);
    const u = sky.current.material.uniforms;
    u.horizon.value.copy(fog.color);
    u.sun.value.copy(sun);
    u.day.value = day;
    u.twilight.value = twilight;
    u.flash.value = flash;
    u.drift.value = drift.current;
    u.time.value = time;
    u.storm.value = storm;
    u.rain.value = world.rain;
    updateRain(rain.current, world, camera, drift.current);
    updateFlies(insects.current, world);
    updateBirds(flock.current, world);
  }, -1);

  return (
    <>
      <fog attach="fog" args={["#c2e5ed", 32, 108]} />
      <directionalLight ref={key} />
      <hemisphereLight ref={fill} args={["#c2e5ed", "#d9b187", 1]} />
      <mesh ref={sky} frustumCulled={false} renderOrder={10}>
        <sphereGeometry args={[330, 36, 18]} />
        <shaderMaterial vertexShader={skyVertex} fragmentShader={skyShader}
          uniforms={uniforms} side={BackSide} depthWrite={false} />
      </mesh>
      <lineSegments ref={rain} frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[buffers.rain, 3]} />
        </bufferGeometry>
        <lineBasicMaterial color="#d0e7ff" transparent depthWrite={false} />
      </lineSegments>
      <mesh ref={flock} frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[buffers.flock, 3]} />
        </bufferGeometry>
        <meshBasicMaterial color="#142035" transparent side={DoubleSide} depthWrite={false} />
      </mesh>
      <points ref={insects} frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[buffers.flies, 3]} />
        </bufferGeometry>
        <shaderMaterial transparent depthWrite={false} blending={AdditiveBlending}
          uniforms={{ time: { value: 0 }, strength: { value: 0 } }}
          vertexShader={`
            uniform float time, strength;
            varying float light;
            void main() {
              vec4 view = modelViewMatrix * vec4(position, 1.);
              gl_Position = projectionMatrix * view;
              gl_PointSize = clamp(155. / max(-view.z, .1), 3., 55.);
              light = strength * (.62 + .38 * sin(time * 3. + float(gl_VertexID)));
              light *= 1. - smoothstep(8., 16., -view.z);
            }
          `}
          fragmentShader={`
            varying float light;
            void main() {
              float d = length(gl_PointCoord - .5);
              float fade = exp(-9. * d) + 1. - smoothstep(.04, .11, d);
              gl_FragColor = vec4(1., .97, .46, fade * light);
            }
          `}
        />
      </points>
    </>
  );
}
