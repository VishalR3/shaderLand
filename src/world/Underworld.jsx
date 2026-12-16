import { label } from "./expedition";
import { useEffect, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { MathUtils } from "three";

const engineZ = -14;
const stones = [
  [-3.4, 10, 1.45],
  [3.4, 10, 1.45],
  [-1.5, 5, 1.7],
  [4.7, 4, 1.4],
  [1.45, 0, 1.76],
  [-4.4, -1, 1.5],
  [-2, -5, 1.74],
  [4.4, -5, 1.15],
  [-3.9, -10, 1.42],
  [3.9, -10, 1.42],
];
const blocks = [...stones, [0, engineZ, 1.75]];
const gold = "#ffcb69";
const aqua = "#4efae6";

function Chamber() {
  return (
    <>
      <mesh position={[0, -0.31, 0]}>
        <boxGeometry args={[15, 0.6, 37]} />
        <meshStandardMaterial color="#26304c" roughness={0.72} />
      </mesh>
      <mesh position={[0, 4, -18]}>
        <boxGeometry args={[16, 10, 1]} />
        <meshLambertMaterial color="#343450" />
      </mesh>
      {[-1, 1].map((side) => (
        <group key={side} position-x={side * 7.7}>
          <mesh position-y={4}>
            <boxGeometry args={[1.4, 10, 37]} />
            <meshLambertMaterial color="#272744" />
          </mesh>
          {[-16, -10, -4, 2, 8, 14].map((z) => (
            <group key={z} position-z={z}>
              <mesh position-y={4}>
                <cylinderGeometry args={[1.15, 1.5, 9, 6]} />
                <meshLambertMaterial color="#4f4870" />
              </mesh>
              <mesh
                position={[-side * 1.2, 3, z % 4 === 0 ? 0.2 : 0]}
                scale={[0.33, 1.65, 0.33]}
              >
                <octahedronGeometry />
                <meshBasicMaterial color={side > 0 ? "#b48aff" : aqua} />
              </mesh>
            </group>
          ))}
        </group>
      ))}
      {stones.map(([x, z, r], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh position-y={0.37}>
            <cylinderGeometry args={[r * 0.74, r, 0.84, 7]} />
            <meshLambertMaterial color="#55567c" />
          </mesh>
          {[-1, 0, 1].map((j) => (
            <mesh
              key={j}
              position={[j * 0.44, j === 0 ? 1.46 : 0.94, j * 0.18]}
              rotation-z={-j * 0.4}
              scale={[0.34, j === 0 ? 1.17 : 0.68, 0.33]}
            >
              <octahedronGeometry />
              <meshStandardMaterial
                color={i % 2 ? "#5a3acf" : "#3497b6"}
                emissive={i % 2 ? "#7139d9" : "#14b7ac"}
                emissiveIntensity={j ? 0.47 : 0.85}
                flatShading
              />
            </mesh>
          ))}
        </group>
      ))}
      {Array.from({ length: 14 }, (_, i) => {
        const z = 13 - i * 1.93;
        const x = i < 3 || i > 10 ? 0 : 1.18 * Math.cos((z - 5) * 0.62);
        return (
          <group key={i} position={[x, 0, z]}>
            <mesh>
              <boxGeometry args={[2.2, 0.07, 1.84]} />
              <meshLambertMaterial color="#4a5173" />
            </mesh>
            {[-1, 1].map((side) => (
              <mesh key={side} position={[side * 0.82, 0.04, 0]}>
                <boxGeometry args={[0.035, 0.02, 1.48]} />
                <meshBasicMaterial color="#42d0d1" />
              </mesh>
            ))}
          </group>
        );
      })}
    </>
  );
}

function Engine() {
  const rings = useRef([]),
    core = useRef();
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    rings.current.forEach((ring, i) => {
      ring.rotation.y = 0.8 * Math.sin(t * 0.68 + i);
      ring.rotation.z = t * (i % 2 ? 0.45 : -0.3);
    });
    core.current.rotation.y = t;
    core.current.position.y = 2.34 + Math.sin(t * 1.7) * 0.16;
  });
  return (
    <group position-z={engineZ}>
      <mesh position-y={0.35}>
        <cylinderGeometry args={[1.3, 1.82, 0.76, 10]} />
        <meshLambertMaterial color="#907168" />
      </mesh>
      <mesh position-y={0.74}>
        <cylinderGeometry args={[1.17, 1.26, 0.13, 10]} />
        <meshBasicMaterial color={gold} />
      </mesh>
      <mesh ref={core} scale={[0.62, 0.98, 0.62]}>
        <octahedronGeometry />
        <meshBasicMaterial color="#fff8c6" />
      </mesh>
      {[0, 1, 2].map((i) => (
        <mesh
          key={i}
          position-y={2.34}
          ref={(node) => {
            rings.current[i] = node;
          }}
        >
          <torusGeometry args={[1.07 + i * 0.39, 0.057, 6, 10]} />
          <meshBasicMaterial color={i === 1 ? aqua : gold} />
        </mesh>
      ))}
      <pointLight
        position={[0, 2.55, 1]}
        color="#ffa560"
        intensity={48}
        distance={11}
      />
    </group>
  );
}

export default function Underworld({ world, go }) {
  const held = useRef(new Set()),
    avatar = useRef(),
    legs = useRef([]),
    phase = useRef(0);
  const near = useRef(false);
  useEffect(() => {
    const { keys } = world,
      input = held.current;
    const down = (e) => {
      if (world.mode !== "below" || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.code === keys.interact && near.current && !e.repeat) {
        e.preventDefault();
        input.clear();
        go("vault");
        return;
      }
      if (
        [
          keys.forward,
          keys.back,
          keys.left,
          keys.right,
          keys.sprint,
          "ShiftRight",
          "ArrowUp",
          "ArrowDown",
          "ArrowLeft",
          "ArrowRight",
        ].includes(e.code)
      ) {
        e.preventDefault();
        input.add(e.code);
      }
    };
    const up = (e) => input.delete(e.code);
    const clear = () => input.clear();
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", clear);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", clear);
      clear();
    };
  }, [world, go]);

  useFrame(({ camera }, delta) => {
    const { keys } = world;
    const key = (binding, arrow) =>
      Number(held.current.has(binding) || held.current.has(arrow));
    const x = key(keys.right, "ArrowRight") - key(keys.left, "ArrowLeft");
    const z = key(keys.back, "ArrowDown") - key(keys.forward, "ArrowUp");
    const dt = Math.min(0.08, delta);
    const hero = avatar.current,
      p = hero.position;
    if (x || z) {
      const speed = key(keys.sprint, "ShiftRight") ? 7 : 4.3;
      const stride = (speed * dt) / Math.hypot(x, z);
      p.x += x * stride;
      p.z += z * stride;
      for (const [cx, cz, r] of blocks) {
        const dx = p.x - cx,
          dz = p.z - cz,
          d = Math.hypot(dx, dz);
        if (d < r + 0.28) {
          p.x = cx + (dx * (r + 0.28)) / d;
          p.z = cz + (dz * (r + 0.28)) / d;
        }
      }
      p.x = MathUtils.clamp(p.x, -5.45, 5.45);
      p.z = MathUtils.clamp(p.z, -16, 16);
      hero.rotation.y = Math.atan2(-x, -z);
      phase.current += speed * dt * 2.7;
    }
    legs.current.forEach((leg, i) => {
      leg.rotation.x =
        x || z ? Math.sin(phase.current + i * Math.PI) * 0.64 : 0;
    });
    near.current = Math.hypot(p.x, p.z - engineZ) < 3.7;
    world.underHint = near.current
      ? label(keys.interact) + " · Activate the engine"
      : "Follow the blue path to the engine";
    camera.position.set(p.x * 0.82, 5.9, p.z + 5.9);
    camera.lookAt(p.x, 0.6, p.z - 1.65);
  });

  return (
    <>
      <color attach="background" args={["#100f24"]} />
      <fog attach="fog" args={["#100f24", 10, 38]} />
      <hemisphereLight args={["#9eb7ff", "#56365a", 1.45]} />
      <directionalLight
        position={[5, 10, 7]}
        color="#b1b9fa"
        intensity={1.45}
      />
      <Chamber />
      <Engine />
      <group ref={avatar} position={[0, 0.05, 13]}>
        {[-1, 1].map((side) => (
          <mesh
            key={side}
            position={[side * 0.368, 0.96, 0]}
            rotation-z={side * 0.19}
          >
            <capsuleGeometry args={[0.1, 0.36, 3, 6]} />
            <meshLambertMaterial color="#d26929" />
          </mesh>
        ))}
        {[-1, 1].map((side, i) => (
          <group
            key={side}
            position={[side * 0.14, 0.62, 0]}
            ref={(node) => {
              legs.current[i] = node;
            }}
          >
            <mesh position-y={-0.29}>
              <capsuleGeometry args={[0.11, 0.38, 3, 6]} />
              <meshLambertMaterial color="#40283c" />
            </mesh>
          </group>
        ))}
        <mesh position-y={0.91}>
          <cylinderGeometry args={[0.27, 0.42, 0.78, 9]} />
          <meshLambertMaterial color="#f68c31" />
        </mesh>
        <mesh position-y={1.48}>
          <icosahedronGeometry args={[0.33, 1]} />
          <meshLambertMaterial color="#763d34" />
        </mesh>
        <mesh position-y={1.68}>
          <cylinderGeometry args={[0.24, 0.51, 0.15, 12]} />
          <meshLambertMaterial color="#ffba48" />
        </mesh>
        <mesh position-y={1.81}>
          <cylinderGeometry args={[0.19, 0.26, 0.21, 12]} />
          <meshLambertMaterial color="#ffbc65" />
        </mesh>
        <mesh position={[0, 1, 0.31]}>
          <boxGeometry args={[0.44, 0.51, 0.25]} />
          <meshLambertMaterial color="#127871" />
        </mesh>
        <mesh position={[0, 1, 0.46]}>
          <octahedronGeometry args={[0.105]} />
          <meshBasicMaterial color={gold} />
        </mesh>
        <pointLight
          position={[0, 1.8, 0.32]}
          intensity={16}
          color="#ffc66a"
          distance={6}
        />
      </group>
    </>
  );
}

export function CaveGuide({ world, go }) {
  const [hint, setHint] = useState("");
  useEffect(() => {
    const timer = setInterval(() => setHint(world.underHint), 100);
    return () => clearInterval(timer);
  }, [world]);
  return (
    <aside>
      <div className="controls">
        <button className="glass toggle" onClick={() => go("play")}>
          Surface · Esc
        </button>
      </div>
      <div className="feedback">
        <div className="glass">{hint || "Find the engine"}</div>
      </div>
    </aside>
  );
}
