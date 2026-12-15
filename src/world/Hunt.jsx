import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Object3D, Raycaster, Vector2, Vector3 } from "three";
import { arc, launch, pick, tickShots } from "./game";
import { updateAnimals } from "./wildlife";

export default function Hunt({ world }) {
  const { camera, gl } = useThree();
  const sparks = useRef();
  const aim = useMemo(
    () => ({
      ray: new Raycaster(),
      cursor: new Vector2(),
      start: new Vector3(),
      end: new Vector3(),
      dot: new Object3D(),
      direction: new Vector3(),
      forward: new Vector3(0, 0, 1),
      active: false,
      fire: false,
    }),
    [],
  );
  useEffect(() => {
    const canvas = gl.domElement;
    let audio, pointer;
    function move(e) {
      if (pointer != null && pointer !== e.pointerId) return;
      const box = canvas.getBoundingClientRect();
      aim.cursor.set(
        (2 * (e.clientX - box.left)) / box.width - 1,
        1 - (2 * (e.clientY - box.top)) / box.height,
      );
      aim.active = true;
    }
    world.chime = (freq) => {
      if (!audio) return;
      const osc = audio.createOscillator(),
        gain = audio.createGain();
      const now = audio.currentTime;
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.45, now + 0.14);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
      osc.connect(gain).connect(audio.destination);
      osc.start();
      osc.stop(now + 0.24);
    };
    function down(e) {
      if (
        e.button !== 0 ||
        pointer != null ||
        (e.pointerType === "touch" &&
          (e.offsetX < canvas.clientWidth / 3 || !world.touchAim))
      )
        return;
      pointer = e.pointerId;
      canvas.setPointerCapture(pointer);
      move(e);
      world.draw = world.time;
      if (window.AudioContext) audio ??= new AudioContext();
      audio?.resume();
    }
    function up(e) {
      if (e.pointerId !== pointer) return;
      move(e);
      pointer = null;
      aim.fire = true;
    }
    function cancel() {
      pointer = null;
      world.draw = null;
      aim.fire = false;
      aim.active = false;
    }
    function leave() {
      if (pointer == null) aim.active = false;
    }
    function key(e) {
      if (e.key === "Escape") cancel();
    }
    const events = [
      [canvas, "pointerdown", down],
      [canvas, "pointermove", move],
      [canvas, "pointerup", up],
      [canvas, "pointercancel", cancel],
      [canvas, "pointerleave", leave],
      [window, "blur", cancel],
      [window, "keydown", key],
    ];
    events.forEach(([el, type, fn]) => el.addEventListener(type, fn));
    return () => {
      events.forEach(([el, type, fn]) => el.removeEventListener(type, fn));
      cancel();
      audio?.close();
      delete world.chime;
    };
  }, [gl, world, aim]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1);
    updateAnimals(world, dt);
    const { ray, cursor, start, end, dot } = aim;
    dot.quaternion.identity();
    let n = 0;
    function trail(from, to, power, t, r) {
      arc(from, to, power, t, dot.position);
      dot.scale.setScalar(r);
      dot.updateMatrix();
      sparks.current.setMatrixAt(n++, dot.matrix);
    }
    world.target = null;
    if (aim.active || aim.fire || world.draw !== null) {
      camera.updateMatrixWorld();
      ray.setFromCamera(cursor, camera);
      world.target = pick(world, ray.ray, end);
      if (world.draw !== null) {
        world.charge = Math.min(1, (world.time - world.draw) / 0.78);
        const yaw = Math.atan2(world.player.x - end.x, world.player.z - end.z);
        world.aimYaw = yaw;
        start.copy(world.player);
        start.x -= 0.48 * Math.sin(yaw) - 0.42 * Math.cos(yaw);
        start.y += 1.12;
        start.z -= 0.48 * Math.cos(yaw) + 0.42 * Math.sin(yaw);
        if (aim.fire) {
          launch(world, start, end);
          world.chime(290);
          aim.fire = false;
        } else {
          for (let i = 1; i <= 22; i++)
            trail(start, end, world.charge, i / 22, i === 22 ? 0.09 : 0.028);
        }
      }
    }
    tickShots(world, dt);
    for (const shot of world.shots) {
      if (n + 14 > 512) break;
      const t = shot.age / shot.duration;
      const tangent = arc(
        shot.start,
        shot.end,
        shot.charge,
        t + 0.01,
        aim.direction,
      )
        .sub(shot.position)
        .normalize();
      dot.quaternion.setFromUnitVectors(aim.forward, tangent);
      dot.position.copy(shot.position);
      dot.scale.set(0.11, 0.11, 0.23);
      dot.updateMatrix();
      sparks.current.setMatrixAt(n++, dot.matrix);
      dot.position.addScaledVector(tangent, -0.42);
      dot.scale.set(0.04, 0.04, 0.44);
      dot.updateMatrix();
      sparks.current.setMatrixAt(n++, dot.matrix);
      for (let i = 0; i < 12; i++)
        trail(
          shot.start,
          shot.end,
          shot.charge,
          Math.max(0, (shot.age - i * 0.006) / shot.duration),
          0.065 - i * 0.005,
        );
    }
    sparks.current.count = n;
    sparks.current.instanceMatrix.needsUpdate = true;
  }, -0.5);
  return (
    <instancedMesh
      ref={sparks}
      args={[undefined, undefined, 512]}
      frustumCulled={false}
    >
      <octahedronGeometry args={[1]} />
      <meshBasicMaterial color="#87fffe" toneMapped={false} />
    </instancedMesh>
  );
}
