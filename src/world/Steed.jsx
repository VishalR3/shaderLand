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
  const horse = useRef(),
    bird = useRef(),
    board = useRef(),
    wings = useRef([]);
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
    horse.current.visible = world.mount === "horse";
    bird.current.visible = world.mount === "bird";
    board.current.visible = world.mount === "board";
    if (bird.current.visible) {
      const flap =
        Math.sin(world.time * (world.velocity.y > 0 ? 9 : 5)) *
        (world.grounded ? 0.08 : 0.38);
      wings.current[0].rotation.z = -0.14 - flap;
      wings.current[1].rotation.z = 0.14 + flap;
    }
    if (board.current.visible) {
      board.current.rotation.x = -0.04 + Math.sin(world.time * 6) * 0.032;
      board.current.rotation.z = Math.cos(world.time * 4) * 0.06;
    }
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
      <group ref={board}>
        <Shape at={[0, 0, 0]} size={[0.47, 0.09, 1.52]} color="#102c69" />
        <Shape
          at={[0, 0.02, 0]}
          size={[0.42, 0.085, 1.36]}
          color="#2dd5db"
          light
        />
        <Shape at={[0, 0.065, 0]} size={[0.19, 0.046, 1.12]} color="#fff5cc" />
        <Shape
          at={[0, 0.075, -1.18]}
          size={[0.27, 0.065, 0.46]}
          color="#ff9e35"
          angle={0.2}
        />
      </group>
      <group ref={bird}>
        <Shape at={[0, 1, 0]} size={[0.55, 0.57, 1.27]} color="#196071" />
        <Shape
          at={[0, 1.41, -0.91]}
          size={[0.37, 0.41, 0.52]}
          color="#ffefc2"
        />
        <Shape
          at={[0, 1.35, -1.42]}
          size={[0.2, 0.15, 0.42]}
          color="#f59422"
          angle={-0.19}
        />
        <Shape
          at={[0, 1.09, 1.08]}
          size={[0.6, 0.13, 1.08]}
          color="#265696"
          angle={0.08}
        />
        <Shape
          at={[0, 1.2, 1.34]}
          size={[0.23, 0.08, 1.02]}
          color="#4cedd5"
          angle={0.08}
          light
        />
        {[-1, 1].map((side, i) => (
          <group key={side}>
            <Shape
              at={[side * 0.27, 1.45, -1.12]}
              size={[0.07, 0.08, 0.09]}
              color="#10243c"
            />
            <Shape
              at={[side * 0.21, 0.42, -0.11]}
              size={[0.14, 0.26, 0.15]}
              color="#e49228"
            />
            <Shape
              at={[side * 0.21, 0.19, -0.21]}
              size={[0.15, 0.11, 0.25]}
              color="#ffbe5a"
            />
            <group
              position={[side * 0.32, 1.16, 0]}
              ref={(node) => {
                wings.current[i] = node;
              }}
            >
              <Shape
                at={[side * 0.85, 0, 0]}
                size={[1.25, 0.21, 0.8]}
                color="#239498"
              />
              {[0, 1, 2, 3, 4].map((j) => (
                <group
                  key={j}
                  position={[side * (1.86 - j * 0.21), 0, j * 0.26 - 0.38]}
                  rotation-y={side * (0.17 - j * 0.15)}
                >
                  <Shape
                    at={[0, 0, 0]}
                    size={[1.16 - j * 0.065, 0.102, 0.24]}
                    color={
                      ["#076380", "#278ea0", "#43afae", "#4ddac8", "#9eeed4"][j]
                    }
                  />
                  <Shape
                    at={[side * (0.91 - j * 0.06), 0, 0]}
                    size={[0.27, 0.073, 0.146]}
                    color="#fdd982"
                    light
                  />
                </group>
              ))}
            </group>
          </group>
        ))}
      </group>
      <group ref={horse}>
        <Shape at={[0, 1.05, 0.03]} size={[0.41, 0.48, 1.03]} />
        <Shape at={[0, 1.49, -0.71]} size={[0.31, 0.74, 0.38]} angle={-0.49} />
        <Shape at={[0, 2, -1.16]} size={[0.29, 0.33, 0.53]} angle={-0.4} />
        <Shape
          at={[0, 1.82, -1.52]}
          size={[0.23, 0.22, 0.25]}
          color="#252943"
        />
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
    </group>
  );
}
