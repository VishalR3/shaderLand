import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Color } from "three";
import { height } from "./terrain";
import vertexShader from "./water.vert?raw";
import fragmentShader from "./water.frag?raw";

const segments = 192;
const size = 288;

export default function Water({ world }) {
  const lake = useRef();
  const bed = useMemo(() => new Float32Array((segments + 1) ** 2), []);
  const initialUniforms = useMemo(() => ({
    sun: { value: world.sun }, swimmer: { value: world.player },
    time: { value: 0 }, daylight: { value: 1 }, wind: { value: 0 },
    rain: { value: 0 }, wake: { value: 0 },
    haze: { value: new Color() }, nearFog: { value: 0 }, farFog: { value: 110 },
  }), [world]);

  useFrame(({ scene }) => {
    const mesh = lake.current;
    const x = Math.round(world.player.x / 15) * 15;
    const z = Math.round(world.player.z / 15) * 15;
    if (mesh.position.x !== x || mesh.position.z !== z || !mesh.userData.ready) {
      mesh.position.set(x, 0, z);
      const { position, depthToBed } = mesh.geometry.attributes;
      for (let i = 0; i < position.count; i++) {
        bed[i] = -height(x + position.getX(i), z - position.getY(i));
      }
      depthToBed.needsUpdate = true;
      mesh.userData.ready = true;
    }
    const { uniforms } = mesh.material;
    uniforms.sun.value.copy(world.sun);
    uniforms.swimmer.value.copy(world.player);
    uniforms.time.value = world.time;
    uniforms.daylight.value = world.day;
    uniforms.wind.value = world.wind;
    uniforms.rain.value = world.rain;
    uniforms.wake.value = height(world.player.x, world.player.z) < 0.05
      ? Math.min(1, 0.15 + world.speed * 0.3) : 0;
    uniforms.haze.value.copy(scene.fog.color);
    uniforms.nearFog.value = scene.fog.near;
    uniforms.farFog.value = scene.fog.far;
  });

  return (
    <mesh ref={lake} rotation-x={-Math.PI / 2}>
      <planeGeometry args={[size, size, segments, segments]}>
        <bufferAttribute attach="attributes-depthToBed" args={[bed, 1]} />
      </planeGeometry>
      <shaderMaterial uniforms={initialUniforms} vertexShader={vertexShader} fragmentShader={fragmentShader} />
    </mesh>
  );
}
