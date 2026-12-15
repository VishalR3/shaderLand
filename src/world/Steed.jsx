import { useFrame } from "@react-three/fiber";
import { useRef } from "react";

function Shape({ at, size, color = "#435588", angle = 0, light = false }) {
  return (
    <mesh position={at} scale={size} rotation-x={angle}>
      <dodecahedronGeometry args={[1]} />
      {light ? (
        <meshBasicMaterial color={color} />
      ) : (
        <meshLambertMaterial color={color} flatShading />
      )}
    </mesh>
  );
}
export default function Steed({ world }) {
  const root = useRef(),
    legs = useRef([]),
    tail = useRef(),
    phase = useRef(0);
  useFrame((_, dt) => {
    const group = root.current;
    group.visible =
      world.mounted && !(world.mode === "photo" && world.hidePlayer);
    if (!group.visible) return;
    if (world.mode === "play")
      phase.current += Math.min(dt, 0.1) * world.speed * 1.45;
    const amount = Math.min(1, world.speed / 5);
    group.position.copy(world.player);
    group.position.y +=
      0.07 +
      0.04 * Math.sin(world.time * 2.5) +
      0.045 * amount * Math.cos(phase.current * 2);
    group.rotation.y = world.rideYaw ?? 0;
    tail.current.rotation.x =
      -0.52 - 0.46 * amount + 0.15 * Math.sin(world.time * 4);
    for (let i = 0; i < 4; i++) {
      const stride = phase.current + (i === 0 || i === 3 ? 0 : Math.PI);
      legs.current[i].rotation.x = 0.55 * amount * Math.sin(stride);
      legs.current[i].children[1].rotation.x =
        -amount * Math.max(0, Math.cos(stride)) * 0.8;
    }
  });
  return (
    <group ref={root}>
      <Shape at={[0, 1.05, 0.03]} size={[0.41, 0.48, 1.03]} />
      <Shape at={[0, 1.49, -0.71]} size={[0.31, 0.74, 0.38]} angle={-0.49} />
      <Shape at={[0, 2, -1.16]} size={[0.29, 0.33, 0.53]} angle={-0.4} />
      <Shape at={[0, 1.82, -1.52]} size={[0.23, 0.22, 0.25]} color="#252943" />
      <Shape at={[0, 1.37, 0.12]} size={[0.46, 0.16, 0.49]} color="#753f32" />
      <Shape
        at={[0, 1.61, -0.45]}
        size={[0.15, 0.74, 0.22]}
        angle={-0.5}
        color="#54eddc"
        light
      />
      <group position={[0, 1.27, 0.84]} ref={tail}>
        <Shape
          at={[0, -0.51, 0]}
          size={[0.16, 0.68, 0.2]}
          color="#51cfd0"
          light
        />
        <Shape
          at={[0, -0.98, 0.04]}
          size={[0.105, 0.42, 0.11]}
          color="#c7fff7"
          light
        />
      </group>
      {[-1, 1].map((side) => (
        <group key={side}>
          <Shape
            at={[side * 0.17, 2.29, -0.98]}
            size={[0.089, 0.22, 0.082]}
            angle={0.24}
          />
          <Shape
            at={[side * 0.247, 2.05, -1.25]}
            size={[0.039, 0.064, 0.066]}
            color="#92fefe"
            light
          />
        </group>
      ))}
      {[0, 1, 2, 3].map((i) => (
        <group
          key={i}
          position={[i % 2 ? 0.24 : -0.24, 1.02, i < 2 ? -0.53 : 0.59]}
          ref={(obj) => {
            legs.current[i] = obj;
          }}
        >
          <Shape at={[0, -0.21, 0]} size={[0.17, 0.39, 0.19]} />
          <group position={[0, -0.5, 0]}>
            <Shape
              at={[0, -0.19, 0]}
              size={[0.105, 0.33, 0.102]}
              color="#303660"
            />
            <Shape
              at={[0, -0.445, -0.05]}
              size={[0.135, 0.11, 0.16]}
              color="#64ffeb"
              light
            />
          </group>
        </group>
      ))}
    </group>
  );
}
