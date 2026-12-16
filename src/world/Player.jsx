import { locate, sitesNear } from "./expedition";
import { nearby, tileSize } from "./habitat";
import { movePlayer } from "./traversal";
import TraversalFX from "./TraversalFX";
import { follow } from "./camera";
import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { MathUtils, Vector3 } from "three";
import { height } from "./terrain";

const { clamp, lerp, smoothstep } = MathUtils;
const up = new Vector3(0, 1, 0);
function useController(world) {
  const canvas = useThree((s) => s.gl.domElement);
  const input = useMemo(
    () => ({
      held: new Set(),
      x: 0,
      z: 0,
      yaw: 0,
      pitch: 0.18,
      distance: 5.3,
    }),
    [],
  );

  useEffect(() => {
    let stick, orbit;
    const release = () => {
      input.held.clear();
      input.x = input.z = 0;
      stick = orbit = null;
    };
    world.release = release;
    const keydown = (e) => {
      if (
        (e.altKey && world.keys.look !== "AltLeft") ||
        e.ctrlKey ||
        e.metaKey ||
        !["play", "photo"].includes(world.mode) ||
        ![
          ...Object.values(world.keys),
          "ArrowUp",
          "ArrowLeft",
          "ArrowDown",
          "ArrowRight",
          "ShiftRight",
        ].includes(e.code) ||
        e.target.closest?.("input, textarea, select, button, [contenteditable]")
      )
        return;
      e.preventDefault();
      input.held.add(e.code);
    };
    const keyup = (e) => input.held.delete(e.code);
    const down = (e) => {
      if (!["play", "photo"].includes(world.mode)) return;
      const point = { id: e.pointerId, x: e.clientX, y: e.clientY };
      if (
        world.mode === "play" &&
        e.pointerType === "touch" &&
        e.offsetX < canvas.clientWidth / 3
      ) {
        if (stick) return;
        stick = point;
      } else {
        if (
          orbit ||
          (world.mode === "play" &&
            world.equipped &&
            !input.held.has(world.keys.look) &&
            e.button !== 2)
        )
          return;
        orbit = point;
      }
      canvas.setPointerCapture(e.pointerId);
    };
    const move = (e) => {
      if (
        input.held.has(world.keys.look) &&
        e.pointerType !== "touch" &&
        !orbit
      ) {
        input.yaw -= e.movementX * 0.009;
        input.pitch = clamp(input.pitch + e.movementY * 0.005, 0.025, 1.05);
      } else if (e.pointerId === stick?.id) {
        input.x = (e.clientX - stick.x) / 48;
        input.z = (e.clientY - stick.y) / 48;
      } else if (e.pointerId === orbit?.id) {
        input.yaw -= (e.clientX - orbit.x) * 0.005;
        input.pitch = clamp(
          input.pitch + (e.clientY - orbit.y) * 0.004,
          0.025,
          1.05,
        );
        orbit.x = e.clientX;
        orbit.y = e.clientY;
      }
    };
    const end = (e) => {
      if (e.pointerId === stick?.id) {
        stick = null;
        input.x = input.z = 0;
      }
      if (e.pointerId === orbit?.id) orbit = null;
    };
    const wheel = (e) => {
      if (!["play", "photo"].includes(world.mode)) return;
      e.preventDefault();
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
        input.yaw -= e.deltaX * (e.deltaMode === 1 ? 0.09 : 0.005);
        return;
      }
      const pixels =
        e.deltaY *
        (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? canvas.clientHeight : 1);
      input.distance = clamp(input.distance + pixels * 0.005, 3.2, 9);
    };
    const previousTouchAction = canvas.style.touchAction;
    canvas.style.touchAction = "none";
    const events = [
      [canvas, "contextmenu", (e) => e.preventDefault()],
      [window, "keydown", keydown],
      [window, "keyup", keyup],
      [window, "blur", release],
      [canvas, "pointerdown", down],
      [canvas, "pointermove", move],
      [canvas, "lostpointercapture", end],
      [canvas, "wheel", wheel, { passive: false }],
    ];
    events.forEach(([target, ...args]) => target.addEventListener(...args));
    return () => {
      events.forEach(([target, ...args]) =>
        target.removeEventListener(...args),
      );
      canvas.style.touchAction = previousTouchAction;
      release();
    };
  }, [canvas, input, world]);
  return input;
}

function Accessory() {
  return (
    <>
      <mesh rotation={[0, Math.PI / 2, -Math.PI / 2]}>
        <torusGeometry args={[0.48, 0.034, 6, 18, Math.PI]} />
        <meshLambertMaterial color="#512769" />
      </mesh>
      <mesh>
        <cylinderGeometry args={[0.012, 0.012, 0.96, 5]} />
        <meshBasicMaterial color="#6fffe2" />
      </mesh>
    </>
  );
}

export default function Player({ world }) {
  const input = useController(world);
  const carried = useRef(),
    hand = useRef();
  const coat = useRef(),
    sleeves = useRef([]);
  const root = useRef();
  const body = useRef();
  const scarf = useRef();
  const shadow = useRef();
  const legs = useRef([]);
  const arms = useRef([]);
  const knees = useRef([]);
  const motion = useMemo(
    () => ({
      distance: input.distance,
      lift: 0,
      phase: 0,
      normal: new Vector3(),
    }),
    [input],
  );

  useFrame(({ camera }, delta) => {
    const playing = world.mode === "play",
      photo = world.mode === "photo";
    const dt = playing ? Math.min(delta, 0.1) : 0;
    const keys = world.keys;
    // Let the pointer keep turning the camera at the edge of a laptop screen.
    if (playing && world.draw !== null)
      input.yaw -= dt * 2.65 * (world.edgeTurn || 0);
    input.riding = world.mounted;
    input.yaw +=
      world.turn +
      Math.min(0.1, delta) *
        2.7 *
        (Number(input.held.has(keys.orbitLeft)) -
          Number(input.held.has(keys.orbitRight)));
    world.turn = 0;
    world.heading = input.yaw;
    input.waterLevel = world.waterLevel;
    input.structures = world.structures;
    const color =
      ["#ffae25", "#2873ce", "#9f49cd", "#c93142"][world.outfit] ?? "#ffae25";
    coat.current.color.set(color);
    for (const sleeve of sleeves.current)
      sleeve.color.set(color).multiplyScalar(0.8);
    hand.current.visible = world.equipped;
    carried.current.visible = !world.equipped;
    root.current.visible = !(photo && world.hidePlayer) && !world.effects.shape;
    const fov = photo ? world.fov : 58;
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    if (!playing && world.tile) {
      follow(camera, world.player, input, motion, Math.min(0.1, delta));
      shadow.current.visible =
        !(photo && world.hidePlayer) &&
        world.player.y > world.waterLevel &&
        world.grounded;
      return;
    }
    const { player, time } = world;
    const { held, yaw } = input;
    const key = (a, b) => Number(held.has(a) || held.has(b));
    const x =
      input.x + key(keys.right, "ArrowRight") - key(keys.left, "ArrowLeft");
    const z =
      input.z + key(keys.back, "ArrowDown") - key(keys.forward, "ArrowUp");
    const fast =
      (x !== 0 || z !== 0) &&
      (key(keys.sprint, "ShiftRight") || Math.hypot(input.x, input.z) > 1.6);
    const { velocity } = world;
    const { normal } = motion;
    const board = world.mounted && world.mount === "board";
    const riding = world.mounted && !board;
    const tile =
      Math.round(player.x / tileSize) + ":" + Math.round(player.z / tileSize);
    if (tile !== world.tile) {
      world.objects = nearby(player.x, player.z);
      world.sites = sitesNear(player.x, player.z);
      for (const s of world.sites) {
        if (s.kind === "Ruins") {
          for (const dir of [-1, 1])
            world.objects.push({
              ...s,
              x: s.x + dir * 1.65,
              radius: 0.59,
              h: 3.5,
            });
        } else
          world.objects.push({
            ...s,
            radius: s.kind === "Camp" ? 1.45 : 1.25,
            h: s.kind === "Camp" ? 2.6 : 5,
          });
      }
      for (const o of world.structures || []) {
        if (Math.hypot(o.x - player.x, o.z - player.z) <= 80)
          world.objects.push(o);
      }
      world.tile = tile;
    }
    movePlayer(world, { x, z, fast, hold: held.has(keys.jump) }, dt);
    locate(world);
    const ground = height(player.x, player.z);
    root.current.visible = !world.effects.shape;
    follow(camera, player, input, motion, dt);

    root.current.position.copy(player);
    if (riding) root.current.position.y += 0.87 + 0.04 * Math.sin(time * 2.5);
    if (board) root.current.position.y += 0.13;
    const pace = world.speed;
    const aiming =
      world.equipped && (world.draw !== null || time - world.released < 0.24);
    if (pace > 0.04) world.rideYaw = Math.atan2(-velocity.x, -velocity.z);
    if (world.equipped) root.current.rotation.y = yaw;
    else if (world.mounted) root.current.rotation.y = world.rideYaw ?? yaw;
    else if (pace > 0.01) {
      const turn =
        Math.atan2(-velocity.x, -velocity.z) - root.current.rotation.y;
      root.current.rotation.y +=
        Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-16 * dt));
    }
    motion.phase += dt * pace * lerp(3, 1.95, smoothstep(pace, 3, 6.5));
    const amount = smoothstep(pace, 0, 2.7);
    const step =
      world.mounted || !world.grounded ? 0 : Math.sin(motion.phase) * amount;
    const swim = smoothstep(world.waterLevel - player.y, 0.15, 0.76);
    body.current.position.y =
      0.69 + Math.abs(step) * 0.065 + 0.012 * Math.sin(time * 2.8);
    body.current.rotation.x =
      -(world.mounted ? 0.006 : 0.027) * Math.min(8, pace) -
      swim * 0.46 -
      (world.gliding ? 0.31 : 0);
    body.current.rotation.z = step * 0.05 + world.wallRun * 0.38;
    scarf.current.rotation.x = -0.25 - pace * 0.125 + 0.12 * Math.sin(time * 6);
    scarf.current.rotation.z = 0.38 + 0.18 * Math.sin(time * 5);
    for (let i = 0; i < 2; i++) {
      const sign = i ? 1 : -1;
      const swing = step * sign;
      legs.current[i].rotation.x = swing * (0.5 + pace * 0.04) + swim * 0.2;
      knees.current[i].rotation.x =
        -Math.max(0, -sign * Math.cos(motion.phase)) * amount * 0.8;
      legs.current[i].rotation.z = riding
        ? sign * 0.57
        : board
          ? sign * 0.24
          : 0;
      if (riding) {
        legs.current[i].rotation.x = 0.73;
        knees.current[i].rotation.x = -1;
      } else if (!world.grounded || board) {
        legs.current[i].rotation.x = 0.25 + sign * 0.2;
        knees.current[i].rotation.x = -0.55;
      }
      arms.current[i].rotation.y = 0;
      arms.current[i].rotation.x = -swing * 0.78 + 0.12;
      arms.current[i].rotation.z =
        sign * (0.14 + swim * (1 + Math.sin(time * 4) * 0.48));
      if (world.gliding || board)
        arms.current[i].rotation.z = sign * (world.gliding ? 1.52 : 1.12);
    }
    if (aiming) {
      arms.current[1].rotation.set(1.57, -0.38, 0);
      arms.current[0].rotation.set(1.42, -0.7, 0.1);
    }
    shadow.current.visible = ground > world.waterLevel && player.y - ground < 4;
    if (shadow.current.visible) {
      normal
        .set(
          height(player.x - 0.2, player.z) - height(player.x + 0.2, player.z),
          0.4,
          height(player.x, player.z - 0.2) - height(player.x, player.z + 0.2),
        )
        .normalize();
      shadow.current.quaternion.setFromUnitVectors(up, normal);
      shadow.current.position.set(player.x, ground + 0.035, player.z);
    }
  }, -2);

  // The cursor direction is available after the camera and targeting updates.
  useFrame(() => {
    if (world.mode !== "play" || !world.equipped) return;
    const tracking = world.draw !== null || world.time - world.released < 0.24;
    root.current.rotation.y = tracking ? world.aimYaw : world.heading;
    if (world.mounted) world.rideYaw = root.current.rotation.y;
  }, -0.25);

  return (
    <>
      <TraversalFX world={world} />
      <group ref={shadow}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} scale={[1, 0.72, 1]}>
          <circleGeometry args={[0.47, 20]} />
          <meshBasicMaterial
            color="#18251c"
            transparent
            opacity={0.33}
            depthWrite={false}
          />
        </mesh>
      </group>
      <group ref={root}>
        <group ref={body}>
          <group
            ref={carried}
            position={[-0.15, 0.2, 0.42]}
            rotation={[0, -Math.PI / 2, 0.78]}
            scale={1.28}
          >
            <Accessory />
          </group>
          {[-1, 1].map((side, i) => (
            <group key={side}>
              <group
                position={[side * 0.115, 0, 0]}
                ref={(node) => {
                  legs.current[i] = node;
                }}
              >
                <mesh position={[0, -0.15, 0]}>
                  <cylinderGeometry args={[0.11, 0.085, 0.36, 8]} />
                  <meshLambertMaterial color="#253349" />
                </mesh>
                <group
                  position={[0, -0.3, 0]}
                  ref={(node) => {
                    knees.current[i] = node;
                  }}
                >
                  <mesh position={[0, -0.14, 0]}>
                    <cylinderGeometry args={[0.088, 0.08, 0.28, 8]} />
                    <meshLambertMaterial color="#344352" />
                  </mesh>
                  <mesh
                    position={[0, -0.285, -0.04]}
                    scale={[0.115, 0.12, 0.175]}
                  >
                    <dodecahedronGeometry args={[1]} />
                    <meshLambertMaterial color="#583830" />
                  </mesh>
                </group>
              </group>
              <group
                position={[side * 0.24, 0.39, 0]}
                ref={(node) => {
                  arms.current[i] = node;
                }}
              >
                {i === 1 && (
                  <group
                    ref={hand}
                    position={[0.15, -0.05, 0]}
                    rotation={[-Math.PI / 2, -0.38, 0.42]}
                  >
                    <Accessory />
                  </group>
                )}
                <mesh position={[0, -0.18, 0]}>
                  <capsuleGeometry args={[0.09, 0.31, 3, 8]} />
                  <meshLambertMaterial
                    ref={(node) => {
                      sleeves.current[i] = node;
                    }}
                    color="#ed8a21"
                  />
                </mesh>
                <mesh position={[0, -0.425, -0.04]}>
                  <icosahedronGeometry args={[0.089, 1]} />
                  <meshLambertMaterial color="#603933" />
                </mesh>
              </group>
            </group>
          ))}
          <mesh position={[0, 0.18, 0]} scale={[1, 1, 0.82]}>
            <cylinderGeometry args={[0.235, 0.32, 0.6, 10]} />
            <meshLambertMaterial ref={coat} color="#ffae25" />
          </mesh>
          <mesh position={[0, 0.49, 0]}>
            <cylinderGeometry args={[0.23, 0.295, 0.14, 10]} />
            <meshLambertMaterial color="#df3223" />
          </mesh>
          <group ref={scarf} position={[0.19, 0.53, 0.175]}>
            <mesh position={[0, -0.305, 0]}>
              <boxGeometry args={[0.12, 0.64, 0.045]} />
              <meshLambertMaterial color="#ff4027" />
            </mesh>
          </group>
          <mesh position={[0, 0.72, 0]}>
            <icosahedronGeometry args={[0.285, 1]} />
            <meshLambertMaterial color="#402933" />
          </mesh>
          <mesh position={[0, 0.695, -0.115]} scale={[1, 1, 0.87]}>
            <icosahedronGeometry args={[0.23, 1]} />
            <meshLambertMaterial color="#f09d69" />
          </mesh>
          {[-1, 1].map((side) => (
            <mesh
              key={side}
              position={[side * 0.088, 0.69, -0.298]}
              scale={[1, 1.7, 1]}
            >
              <sphereGeometry args={[0.023, 6, 5]} />
              <meshBasicMaterial color="#271e26" />
            </mesh>
          ))}
          <group position={[0, 0.84, 0]} rotation={[0.09, 0, -0.055]}>
            <mesh>
              <cylinderGeometry args={[0.33, 0.48, 0.055, 16]} />
              <meshLambertMaterial color="#fed481" />
            </mesh>
            <mesh position={[0, 0.125, 0]}>
              <cylinderGeometry args={[0.205, 0.295, 0.235, 12]} />
              <meshLambertMaterial color="#ffc65f" />
            </mesh>
            <mesh position={[0, 0.065, 0]}>
              <cylinderGeometry args={[0.27, 0.302, 0.076, 12]} />
              <meshLambertMaterial color="#864829" />
            </mesh>
            <mesh
              position={[-0.264, 0.205, 0.114]}
              rotation={[0.21, 0, 0.55]}
              scale={[0.058, 0.19, 0.032]}
            >
              <octahedronGeometry args={[1]} />
              <meshLambertMaterial color="#40ceac" />
            </mesh>
          </group>
          <group position={[0, 0.205, 0.237]}>
            <mesh scale={[0.245, 0.265, 0.143]}>
              <dodecahedronGeometry args={[1]} />
              <meshLambertMaterial color="#186063" />
            </mesh>
            <mesh position={[0, -0.055, 0.103]}>
              <boxGeometry args={[0.265, 0.175, 0.087]} />
              <meshLambertMaterial color="#278582" />
            </mesh>
            <mesh position={[0, 0.018, 0.155]}>
              <boxGeometry args={[0.05, 0.075, 0.025]} />
              <meshLambertMaterial color="#ffc252" />
            </mesh>
            <mesh position={[0, 0.17, 0.078]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.085, 0.085, 0.48, 10]} />
              <meshLambertMaterial color="#fae1b4" />
            </mesh>
            {[-1, 1].map((side) => (
              <mesh
                key={side}
                position={[side * 0.139, 0.17, 0.078]}
                rotation={[0, 0, Math.PI / 2]}
              >
                <cylinderGeometry args={[0.092, 0.092, 0.043, 10]} />
                <meshLambertMaterial color="#6a3724" />
              </mesh>
            ))}
          </group>
        </group>
      </group>
    </>
  );
}
