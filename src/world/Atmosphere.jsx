import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import {
  AdditiveBlending,
  BackSide,
  Color,
  DoubleSide,
  MathUtils,
  Vector3,
} from "three";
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

const snowMist = new Color("#dce4ec");
const blood = new Color("#ad2448");
const ribbon = new Color("#228d92");
const dream = new Color("#9073bc");
const drops = 1350;
const flies = 130;
const birds = 11;
const { sin, cos } = Math;
const wrap = (p, size) => p - size * Math.floor(p / size + 0.5);

// Wrap a deterministic field of raindrops around the lens. Integrating wind
// separately keeps gusts from teleporting drops as the weather changes.
function updateRain(lines, world, camera, drift) {
  const snow = world.snow > world.rain;
  lines.visible = snow || world.rain > 0.01;
  if (!lines.visible) return;
  const { x, y, z } = camera.position;
  const positions = lines.geometry.attributes.position;
  const count = world.low ? 640 : drops;
  lines.geometry.setDrawRange(0, count * 2);
  for (let i = 0; i < count; i++) {
    const dx = wrap(
      i * 41.341 + drift * 220 - x + (snow ? 0.55 * sin(i + world.time) : 0),
      24,
    );
    const dz = wrap(i * 14.891 + drift * 52.8 - z, 24);
    const dy = wrap(
      i * 8.176 - world.time * (snow ? 1.7 + (i % 5) * 0.16 : 14 + (i % 5)) - y,
      16,
    );
    positions.setXYZ(2 * i, dx, dy, dz);
    positions.setXYZ(
      2 * i + 1,
      dx - world.wind * (snow ? 0.03 : 0.19),
      dy + (snow ? 0.055 : 0.34),
      dz - world.wind * 0.046,
    );
  }
  lines.position.copy(camera.position);
  lines.material.opacity = snow ? 0.94 * world.snow : world.rain * 0.32;
  positions.needsUpdate = true;
}

function updateFlies(points, world) {
  const strength = (1 - world.day) * (1 - world.rain);
  points.visible = strength > 0.005;
  if (!points.visible) return;
  const positions = points.geometry.attributes.position;
  const { x, z } = world.player;
  const t = world.time;
  for (let i = 0; i < flies; i++) {
    const px = x + wrap(i * 18.235 + sin(t * 0.65 + i) - x, 28);
    const pz = z + wrap(i * 8.989 + cos(t * 0.41 + i * 3) - z, 28);
    const py =
      Math.max(height(px, pz), world.waterLevel) +
      1.3 +
      0.72 * cos(i + t * 0.93);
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
  flock.visible = flock.material.opacity > 0.005;
  if (!flock.visible) return;
  flock.position.set(world.player.x, 0, world.player.z);
  for (let i = 0; i < birds; i++) {
    const a = t * 0.14 + i * 0.043 - 0.23;
    const x = 36 * sin(a),
      z = -(40 + 3.6 * sin(8 * i)) * cos(a);
    const y = 10 + sin(31 * i) * 1.4 + sin(t + i);
    const flap = sin(t * 8 + i * 3) * 0.31;
    for (let j = 0; j < 2; j++) {
      const k = 6 * i + 3 * j;
      const span = (j === 0 ? 0.49 : -0.49) * (1 - Math.abs(flap));
      positions.setXYZ(k, x + 0.22 * cos(a), y, z + 0.22 * sin(a));
      positions.setXYZ(k + 1, x - 0.2 * cos(a), y, z - 0.2 * sin(a));
      positions.setXYZ(
        k + 2,
        x - span * sin(a),
        y + flap + 0.12,
        z + span * cos(a),
      );
    }
  }
  positions.needsUpdate = true;
}

export default function Atmosphere({ world }) {
  const sky = useRef(),
    key = useRef(),
    fill = useRef();
  const rain = useRef(),
    insects = useRef(),
    flock = useRef();
  const drift = useRef(0);
  const uniforms = useMemo(
    () => ({
      sun: { value: new Vector3() },
      bloodMoon: { value: 0 },
      shower: { value: 0 },
      aurora: { value: 0 },
      fracture: { value: 0 },
      horizon: { value: new Color() },
      day: { value: 1 },
      twilight: { value: 0 },
      time: { value: 0 },
      drift: { value: 0 },
      rain: { value: 0 },
      storm: { value: 0 },
      flash: { value: 0 },
    }),
    [],
  );
  const buffers = useMemo(
    () => ({
      rain: new Float32Array(drops * 6),
      flies: new Float32Array(flies * 3),
      flock: new Float32Array(birds * 18),
    }),
    [],
  );

  useFrame(({ camera, scene }, delta) => {
    const { day, wind, time, sun, storm } = world;
    const id = world.event?.id;
    const bloodMoon = id === "blood",
      aurora = id === "aurora";
    const mist = Math.max(world.mist, world.snow * 0.59);
    const twilight =
      bloodMoon || aurora
        ? 0
        : 1 - MathUtils.smoothstep(Math.abs(sun.y), 0.015, 0.32);
    const flash = storm * Math.exp(-5 * (time % 9.7));
    const fog = scene.fog;
    fog.near = 32 - world.rain * 20 - mist * 25;
    fog.far = 108 - world.rain * 32 - storm * 20 - mist * 72;
    fog.color
      .copy(night)
      .lerp(noon, day)
      .lerp(dusk, twilight * 0.87);
    fog.color
      .lerp(overcast, world.rain * (0.28 + 0.72 * day))
      .multiplyScalar(1 - storm * 0.37 + flash * 0.75);

    fog.color.lerp(snowMist, mist * (0.23 + day * 0.57));
    if (bloodMoon) fog.color.lerp(blood, 0.81);
    if (aurora) fog.color.lerp(ribbon, 0.44);
    if (id === "rift") fog.color.lerp(dream, 0.66);

    // Keep the high-resolution light frustum around the explorer.
    const lamp = key.current;
    lamp.castShadow = !world.low;
    lamp.target.position.copy(world.player);
    lamp.target.updateMatrixWorld();
    lamp.position.copy(sun).multiplyScalar(sun.y < 0 ? -55 : 55);
    lamp.position.y = Math.max(13, lamp.position.y);
    lamp.position.add(world.player);
    key.current.color.copy(moonlight).lerp(sunlight, day).lerp(dusk, twilight);
    key.current.intensity =
      (0.46 + 2.1 * day) * (1 - world.rain * 0.8) * (1 - twilight * 0.58);
    fill.current.color.copy(moonlight).lerp(noon, day);
    fill.current.intensity = 0.54 + 1.25 * day - 0.31 * storm + flash * 2;

    key.current.intensity *= 1 - mist * 0.6;
    if (bloodMoon) {
      key.current.color.set("#ff3545");
      key.current.intensity = 2.15;
      fill.current.color.set("#fa8da8");
    }
    if (aurora) fill.current.color.set("#80e6ed");
    if (world.mode === "play")
      drift.current += Math.min(delta, 0.1) * (0.005 + wind * 0.034);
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
    u.rain.value = Math.max(world.rain, mist);
    u.bloodMoon.value = Number(bloodMoon);
    u.shower.value = Number(id === "meteor");
    u.aurora.value = Number(aurora);
    u.fracture.value = Number(id === "rift");
    updateRain(rain.current, world, camera, drift.current);
    updateFlies(insects.current, world);
    updateBirds(flock.current, world);
  }, -1);

  return (
    <>
      <fog attach="fog" args={["#c2e5ed", 32, 108]} />
      <directionalLight
        ref={key}
        shadow-mapSize-width={1536}
        shadow-mapSize-height={1536}
        shadow-camera-top={30}
        shadow-camera-bottom={-30}
        shadow-camera-right={30}
        shadow-camera-left={-30}
        shadow-camera-near={1}
        shadow-camera-far={115}
        shadow-normalBias={0.055}
        shadow-bias={-0.00028}
      />
      <hemisphereLight ref={fill} args={["#c2e5ed", "#d9b187", 1]} />
      <mesh ref={sky} frustumCulled={false} renderOrder={10}>
        <sphereGeometry args={[330, 36, 18]} />
        <shaderMaterial
          vertexShader={skyVertex}
          fragmentShader={skyShader}
          uniforms={uniforms}
          side={BackSide}
          depthWrite={false}
        />
      </mesh>
      <lineSegments ref={rain} frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            args={[buffers.rain, 3]}
          />
        </bufferGeometry>
        <lineBasicMaterial color="#d0e7ff" transparent depthWrite={false} />
      </lineSegments>
      <mesh ref={flock} frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            args={[buffers.flock, 3]}
          />
        </bufferGeometry>
        <meshBasicMaterial
          color="#142035"
          transparent
          side={DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <points ref={insects} frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            args={[buffers.flies, 3]}
          />
        </bufferGeometry>
        <shaderMaterial
          transparent
          depthWrite={false}
          blending={AdditiveBlending}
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
