import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Color, Object3D } from "three";
import { height } from "./terrain";

// All faceted body parts, legs, ears and wings share a single instance buffer.
export default function Fauna({ world }) {
  const mesh = useRef();
  const [root, part, color] = useMemo(
    () => [new Object3D(), new Object3D(), new Color()],
    [],
  );
  useFrame(() => {
    let count = 0,
      flash = false;
    function shape(tint, x, y, z, w, h, d, tilt = 0, bank = 0) {
      part.position.set(x, y, z);
      part.scale.set(w, h, d);
      part.rotation.set(tilt, 0, bank);
      part.updateMatrix();
      part.matrix.premultiply(root.matrix);
      mesh.current.setMatrixAt(count, part.matrix);
      mesh.current.setColorAt(count++, color.set(flash ? "#ffefab" : tint));
    }
    const dark = "#242031",
      ivory = "#fff0cd";
    const reveal = world.effects.vision || world.companion === "owl";
    const water = world.waterLevel ?? 0;
    for (let index = 0; index <= world.animals.length; index++) {
      const bonded = index === world.animals.length;
      const a = bonded ? world.ally : world.animals[index];
      if (!a) continue;
      const { name, size, color: coat } = a.kind;
      const fade = a.hp ? 1 : Math.max(0, 1 - (world.time - a.death) * 1.7);
      if (!fade) continue;
      flash = a.flash > world.time;
      const stride =
        a.alert > world.time || a.moving || a.scared > world.time
          ? Math.sin(a.phase * 2)
          : 0;
      root.position.copy(a.position);
      if (name === "Rabbit") root.position.y += Math.max(0, stride) * 0.18;
      root.rotation.set(0, a.angle, (1 - fade) * 1.55);
      root.scale.setScalar(size * fade);
      root.updateMatrix();
      if (bonded || (reveal && a.hp)) {
        const marker = bonded
          ? "#ffcc37"
          : a.alert > world.time
            ? "#ff4933"
            : "#57ffee";
        const lift = name === "Deer" ? 2.12 : name === "Elephant" ? 1.5 : 1.75;
        shape(
          marker,
          0,
          lift + 0.07 * Math.sin(world.time * 3),
          0,
          0.082,
          0.136,
          0.082,
        );
      }
      if (name === "Owl") {
        const flap = Math.sin(world.time * 8 + a.phase) * 0.72;
        shape(coat, 0, 0.52, 0, 0.34, 0.47, 0.37);
        shape(ivory, 0, 0.46, 0.2, 0.26, 0.37, 0.22);
        shape(coat, 0, 0.98, 0.11, 0.41, 0.35, 0.36);
        for (const side of [-1, 1]) {
          shape(ivory, 0.165 * side, 1, 0.41, 0.19, 0.19, 0.065);
          shape("#ecad36", 0.165 * side, 1, 0.47, 0.12, 0.12, 0.046);
          shape(dark, 0.165 * side, 1, 0.51, 0.062, 0.074, 0.029);
          shape(coat, 0.26 * side, 1.24, 0.13, 0.09, 0.19, 0.1, 0, -side * 0.5);
          shape(
            coat,
            side * 0.69,
            0.6 + flap * 0.4,
            0,
            0.54,
            0.13,
            0.34,
            0,
            side * flap,
          );
          shape(
            "#5b4039",
            side * 1.12,
            0.59 + flap * 0.85,
            -0.085,
            0.36,
            0.09,
            0.29,
            0,
            side * flap,
          );
        }
        shape("#f1aa31", 0, 0.84, 0.47, 0.088, 0.15, 0.094, -0.4);
        continue;
      }
      if (name === "Miniature golem") {
        const rune = "#5dfed0";
        shape(coat, 0, 0.7, 0, 0.4, 0.39, 0.27);
        shape("#43575a", 0, 0.73, 0.24, 0.19, 0.19, 0.07);
        shape(rune, 0, 0.72, 0.31, 0.1, 0.12, 0.052);
        shape(
          coat,
          0,
          1.24 + 0.045 * Math.sin(world.time * 2),
          0,
          0.36,
          0.27,
          0.28,
        );
        shape("#7f9e46", -0.09, 1.46, 0, 0.28, 0.084, 0.21);
        for (const side of [-1, 1]) {
          shape(rune, side * 0.13, 1.25, 0.236, 0.066, 0.044, 0.04);
          shape("#59666b", side * 0.48, 0.81, 0, 0.2, 0.2, 0.2);
          shape(
            coat,
            side * 0.51,
            0.53,
            side * stride * 0.24,
            0.16,
            0.22,
            0.19,
          );
          shape(
            coat,
            side * 0.2,
            0.18,
            -side * stride * 0.18,
            0.154,
            0.21,
            0.19,
          );
        }
        continue;
      }
      if (a.fish) {
        shape(coat, 0, 0, 0, 0.29, 0.42, 0.95);
        shape(
          "#eb5331",
          0.24 * Math.sin(a.phase * 4),
          0,
          -0.92,
          0.14,
          0.45,
          0.35,
        );
        shape(ivory, 0, 0, 0.12, 0.3, 0.43, 0.12);
        continue;
      }
      const elephant = name === "Elephant",
        rabbit = name === "Rabbit",
        bear = name === "Bear";
      const tall = name === "Deer" || name === "Zebra",
        boar = name === "Boar";
      const thick = elephant || bear || boar;
      const lowered = a.activity === "drinking";
      const head = lowered ? 0.42 : tall ? 1.16 : thick ? 0.79 : 0.88;
      const body = tall ? 0.77 : 0.62;
      const width = thick ? 0.43 : 0.29;
      shape(coat, 0, body, 0, width, thick ? 0.46 : 0.32, 0.7);
      if (tall)
        shape(
          coat,
          0,
          lowered ? 0.62 : 0.95,
          0.47,
          0.19,
          0.42,
          0.2,
          lowered ? -0.8 : 0.46,
        );
      shape(coat, 0, head, 0.66, thick ? 0.36 : 0.26, thick ? 0.38 : 0.27, 0.3);
      if (!elephant) {
        shape(
          bear || rabbit || name === "Dog" ? ivory : coat,
          0,
          head - 0.065,
          0.9,
          0.17,
          0.14,
          0.21,
        );
        shape(dark, 0, head - 0.03, 1.07, 0.09, 0.07, 0.075);
      }
      const leg = thick ? 0.13 : 0.074;
      for (const side of [-1, 1]) {
        for (const end of [-1, 1]) {
          const swing = stride * side * end * 0.39;
          shape(
            coat,
            side * width * 0.62,
            body * 0.49,
            end * 0.39 + swing * 0.27,
            leg,
            body * 0.57,
            leg * 1.18,
            swing,
          );
        }
        shape(
          dark,
          side * (thick ? 0.215 : 0.16),
          head + 0.055,
          0.865,
          0.043,
          0.049,
          0.049,
        );
        if (elephant) {
          shape(
            "#706978",
            side * 0.37,
            0.87,
            0.59,
            0.29,
            0.39,
            0.12,
            0,
            side * 0.28,
          );
          shape(ivory, side * 0.18, 0.54, 0.99, 0.047, 0.22, 0.046, -0.72);
        } else if (rabbit)
          shape(
            coat,
            side * 0.12,
            1.29,
            0.61,
            0.1,
            0.42,
            0.083,
            -0.26,
            -side * 0.18,
          );
        else if (bear) shape(coat, side * 0.24, 1.1, 0.62, 0.13, 0.14, 0.09);
        else if (name === "Dog")
          shape("#603323", side * 0.24, 0.89, 0.62, 0.108, 0.23, 0.16);
        else
          shape(
            coat,
            side * 0.16,
            head + 0.23,
            0.63,
            0.09,
            0.18,
            0.088,
            0,
            -side * 0.42,
          );
        if (name === "Deer") {
          shape(
            "#694027",
            side * 0.21,
            head + 0.41,
            0.6,
            0.039,
            0.29,
            0.04,
            0,
            -side * 0.48,
          );
          shape("#694027", side * 0.18, head + 0.51, 0.6, 0.03, 0.15, 0.03);
        }
        if (boar)
          shape(ivory, side * 0.15, 0.74, 0.99, 0.044, 0.14, 0.048, 0.24);
      }
      if (elephant) {
        shape(coat, 0, 0.57, 0.99, 0.125, 0.39, 0.14, -0.17);
        shape(
          coat,
          0.08 * Math.sin(a.phase),
          0.25,
          1.14,
          0.1,
          0.21,
          0.1,
          -0.89,
        );
      }
      if (name === "Zebra")
        for (let i = -2; i <= 2; i++)
          shape(
            dark,
            0,
            0.77,
            i * 0.2,
            0.31 - 0.018 * i * i,
            0.34 - 0.015 * i * i,
            0.055,
            0.18,
          );
      if (name === "Dog" || bonded)
        shape(bonded ? "#ffb825" : "#e52e23", 0, 0.74, 0.57, width, 0.07, 0.27);
      if (name === "Fox" || name === "Spirit cat") {
        const spirit = name === "Spirit cat";
        const sway = 0.2 * Math.sin(world.time * 2 + a.phase);
        shape(ivory, 0, 0.54, 0.51, 0.21, 0.24, 0.18);
        shape(
          coat,
          sway,
          body + 0.21,
          -0.88,
          spirit ? 0.11 : 0.2,
          0.42,
          0.21,
          -0.92,
        );
        shape(ivory, sway * 1.6, body + 0.44, -1.17, 0.12, 0.21, 0.14, -0.67);
        if (spirit)
          for (let i = 0; i < 3; i++) {
            const t = world.time * 2 + i * 2.09;
            shape(
              "#c4ffff",
              Math.cos(t) * 0.62,
              1.18 + 0.13 * Math.sin(t * 3),
              0.65 * Math.sin(t),
              0.073,
              0.073,
              0.073,
            );
          }
        continue;
      }
      shape(
        rabbit ? ivory : coat,
        0.09 * Math.sin(a.phase * 3),
        body,
        -0.7,
        0.11,
        rabbit ? 0.13 : 0.25,
        0.13,
        name === "Dog" ? -0.68 : 0.68,
      );
    }
    flash = false;
    for (const track of world.tracks) {
      const { x, z, angle, until } = track;
      const y = height(x, z);
      if (
        y < water ||
        (world.player.x - x) ** 2 + (world.player.z - z) ** 2 > 25 ** 2
      )
        continue;
      root.position.set(x, y + 0.047, z);
      root.rotation.set(0, angle, 0);
      root.scale.setScalar(Math.min(1, (until - world.time) / 4));
      root.updateMatrix();
      const ink = reveal ? "#65ffea" : "#634631";
      const split = track.name === "Deer" || track.name === "Zebra";
      for (const side of [-1, 1]) {
        shape(ink, 0.115 * side, 0, side * 0.16, 0.072, 0.028, 0.116);
        shape(
          ink,
          0.115 * side,
          0,
          side * 0.16 + 0.127,
          split ? 0.04 : 0.084,
          0.026,
          0.04,
        );
      }
    }
    const butterflies =
      world.day < 0.25 || world.storm > 0.35
        ? 0
        : world.event?.id === "bloom"
          ? 64
          : 24;
    for (let i = 0; i < butterflies; i++) {
      const t = world.time + i * 7;
      const x =
        32 * Math.round((world.player.x - i * 13) / 32) + i * 13 + Math.sin(t);
      const z =
        32 * Math.round((world.player.z - i * 7) / 32) + i * 7 + Math.cos(t);
      const y = height(x, z);
      if (y < water + 0.25) continue;
      root.position.set(x, y + 1.1 + 0.27 * Math.sin(t * 2), z);
      root.rotation.set(0, t, 0);
      root.scale.setScalar(1);
      root.updateMatrix();
      for (const s of [-1, 1])
        shape(
          i % 2 ? "#ff8618" : "#54baff",
          s * 0.07,
          0,
          0,
          0.088,
          0.017,
          0.1,
          0,
          s * Math.sin(t * 13),
        );
    }
    mesh.current.count = count;
    mesh.current.instanceMatrix.needsUpdate = true;
    if (mesh.current.instanceColor)
      mesh.current.instanceColor.needsUpdate = true;
  });
  return (
    <instancedMesh
      ref={mesh}
      args={[undefined, undefined, 1600]}
      frustumCulled={false}
    >
      <dodecahedronGeometry args={[1]} />
      <meshLambertMaterial flatShading />
    </instancedMesh>
  );
}
