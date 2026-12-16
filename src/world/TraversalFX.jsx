import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { Vector3 } from "three";

function SpiritFox({ world }) {
  const root = useRef(),
    tail = useRef(),
    legs = useRef([]);
  useFrame(() => {
    root.current.visible = world.effects.shape;
    if (!root.current.visible) return;
    root.current.position.copy(world.player);
    root.current.position.y = Math.max(
      root.current.position.y,
      world.waterLevel - 0.44,
    );
    root.current.rotation.y = world.rideYaw ?? world.heading;
    const phase = world.time * 13;
    const pace = Math.min(1, world.speed / 4);
    root.current.position.y += Math.abs(Math.sin(phase)) * 0.07 * pace;
    tail.current.rotation.y = Math.sin(phase / 3) * 0.25;
    legs.current.forEach((leg, i) => {
      leg.rotation.x =
        Math.sin(phase) * (i === 1 || i === 2 ? -1 : 1) * pace * 0.71;
    });
  });
  return (
    <group ref={root}>
      <mesh scale={[0.28, 0.34, 0.61]} position={[0, 0.52, 0]}>
        <dodecahedronGeometry />
        <meshLambertMaterial color="#fc7744" />
      </mesh>
      <mesh scale={[0.32, 0.3, 0.33]} position={[0, 0.78, -0.51]}>
        <dodecahedronGeometry />
        <meshLambertMaterial color="#ff8141" />
      </mesh>
      <mesh scale={[0.19, 0.14, 0.23]} position={[0, 0.71, -0.78]}>
        <dodecahedronGeometry />
        <meshLambertMaterial color="#ffeacb" />
      </mesh>
      {[-1, 1].map((side) => (
        <group key={side}>
          <mesh
            position={[side * 0.165, 1.09, -0.45]}
            rotation-z={-side * 0.23}
          >
            <coneGeometry args={[0.15, 0.4, 4]} />
            <meshLambertMaterial color="#813133" />
          </mesh>
          <mesh position={[side * 0.15, 0.84, -0.762]}>
            <sphereGeometry args={[0.04, 6, 4]} />
            <meshBasicMaterial color="#64ffef" />
          </mesh>
        </group>
      ))}
      {[0, 1, 2, 3].map((i) => (
        <group
          ref={(node) => {
            legs.current[i] = node;
          }}
          key={i}
          position={[i % 2 ? 0.14 : -0.14, 0.45, i < 2 ? -0.35 : 0.35]}
        >
          <mesh position={[0, -0.2, 0]}>
            <capsuleGeometry args={[0.073, 0.29, 3, 6]} />
            <meshLambertMaterial color="#452037" />
          </mesh>
        </group>
      ))}
      <group ref={tail} position={[0, 0.55, 0.38]}>
        <mesh
          position={[0, 0.16, 0.4]}
          rotation-x={-0.45}
          scale={[0.18, 0.19, 0.52]}
        >
          <dodecahedronGeometry />
          <meshLambertMaterial color="#fc633a" />
        </mesh>
        <mesh
          position={[0, 0.36, 0.78]}
          rotation-x={-0.45}
          scale={[0.142, 0.146, 0.25]}
        >
          <dodecahedronGeometry />
          <meshBasicMaterial color="#99fff6" />
        </mesh>
      </group>
    </group>
  );
}

export default function TraversalFX({ world }) {
  const root = useRef(),
    wings = useRef(),
    line = useRef(),
    anchor = useRef(),
    echo = useRef();
  const leaves = useRef([]),
    clouds = useRef([]),
    ice = useRef(),
    aura = useRef(),
    pulse = useRef();
  const mid = useMemo(() => new Vector3(), []);
  useFrame(() => {
    const { player: p, time, effects, hook } = world;
    root.current.visible = !(world.mode === "photo" && world.hidePlayer);
    wings.current.visible = world.gliding;
    wings.current.position.copy(p);
    wings.current.rotation.y = world.rideYaw ?? world.heading;
    line.current.visible = anchor.current.visible = !!hook;
    if (hook) {
      mid.copy(p).y += 1.25;
      line.current.position.lerpVectors(mid, hook.target, 0.5);
      line.current.scale.z = mid.distanceTo(hook.target);
      line.current.lookAt(hook.target);
      anchor.current.position.copy(hook.target);
      anchor.current.rotation.y = time * 3;
    }
    echo.current.visible = effects.echo;
    echo.current.position.copy(world.echoPosition);
    ice.current.visible = effects.frost && p.y <= world.waterLevel + 0.22;
    ice.current.position.set(p.x, world.waterLevel + 0.09, p.z);
    aura.current.visible = effects.slow;
    aura.current.position.copy(p);
    pulse.current.visible = time - world.pulseAt < 1;
    pulse.current.position.copy(p).y += 0.18;
    pulse.current.scale.setScalar(0.3 + Math.max(0, time - world.pulseAt) * 5);
    pulse.current.material.opacity = Math.max(0, 1 - (time - world.pulseAt));
    for (const [i, leaf] of leaves.current.entries()) {
      const point = world.leaves[i];
      leaf.visible = !!point;
      if (point) leaf.position.set(point.x, point.y - 0.15, point.z);
    }
    for (const [i, cloud] of clouds.current.entries()) {
      const point = world.clouds[i];
      cloud.visible = !!point;
      if (point) {
        cloud.position.copy(point);
        cloud.scale.setScalar(1.6 - (point.until - time) * 0.6);
        cloud.children[0].material.opacity = (point.until - time) * 0.65;
      }
    }
  });
  return (
    <group ref={root}>
      <SpiritFox world={world} />
      <group ref={echo}>
        <mesh position={[0, 0.69, 0]}>
          <capsuleGeometry args={[0.32, 0.76, 4, 8]} />
          <meshBasicMaterial color="#75fffa" transparent opacity={0.53} />
        </mesh>
        <mesh position={[0, 1.4, 0]}>
          <icosahedronGeometry args={[0.3, 1]} />
          <meshBasicMaterial color="#a5fff5" transparent opacity={0.62} />
        </mesh>
        <mesh position={[0, 1.58, 0]}>
          <cylinderGeometry args={[0.22, 0.48, 0.16, 12]} />
          <meshBasicMaterial color="#6aedff" />
        </mesh>
      </group>
      <group ref={wings}>
        {[-1, 1].map((side) => (
          <group key={side} position={[0, 1.12, 0.21]} rotation-z={side * 0.18}>
            {[0, 1, 2, 3].map((i) => (
              <mesh
                key={i}
                position={[side * (1.18 - i * 0.17), 0, i * 0.22 - 0.16]}
                rotation-y={side * (0.05 - i * 0.14)}
                scale={[1.28 - i * 0.15, 0.064, 0.23]}
              >
                <dodecahedronGeometry />
                <meshBasicMaterial
                  color={["#69fff5", "#55c3eb", "#987cff", "#ffe388"][i]}
                />
              </mesh>
            ))}
          </group>
        ))}
      </group>
      <mesh ref={line}>
        <boxGeometry args={[0.034, 0.034, 1]} />
        <meshBasicMaterial color="#ffd572" />
      </mesh>
      <mesh ref={anchor}>
        <octahedronGeometry args={[0.41]} />
        <meshBasicMaterial color="#fff0a8" />
      </mesh>
      <mesh ref={ice}>
        <cylinderGeometry args={[2.1, 2, 0.09, 8]} />
        <meshLambertMaterial color="#c5ffff" transparent opacity={0.89} />
      </mesh>
      <mesh ref={aura} rotation-x={-Math.PI / 2}>
        <torusGeometry args={[18, 0.06, 4, 64]} />
        <meshBasicMaterial color="#55fff7" />
      </mesh>
      <mesh ref={pulse} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[0.94, 1, 40]} />
        <meshBasicMaterial color="#d0fff7" transparent depthWrite={false} />
      </mesh>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <group
          key={i}
          ref={(node) => {
            leaves.current[i] = node;
          }}
        >
          <mesh scale={[1.8, 0.19, 1.8]}>
            <dodecahedronGeometry />
            <meshLambertMaterial color={i % 2 ? "#80cc5b" : "#53b45c"} />
          </mesh>
          <mesh position={[0, 0.158, 0]}>
            <boxGeometry args={[0.085, 0.05, 2.61]} />
            <meshBasicMaterial color="#dfff8b" />
          </mesh>
          <mesh position={[0, -5, 0]}>
            <cylinderGeometry args={[0.16, 0.26, 10, 6]} />
            <meshLambertMaterial color="#468e46" />
          </mesh>
        </group>
      ))}
      {[0, 1, 2].map((i) => (
        <group
          key={i}
          ref={(node) => {
            clouds.current[i] = node;
          }}
        >
          <mesh scale={[0.93, 0.19, 0.78]}>
            <icosahedronGeometry args={[1, 1]} />
            <meshBasicMaterial color="#ccffff" transparent depthWrite={false} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
