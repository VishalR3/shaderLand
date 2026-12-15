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
    for (const a of world.animals) {
      if (!a) continue;
      const { name, size, color: coat } = a.kind;
      const fade = a.hp ? 1 : Math.max(0, 1 - (world.time - a.death) * 1.7);
      if (!fade) continue;
      flash = a.flash > world.time;
      const stride =
        a.alert>world.time || a.moving || a.scared > world.time ? Math.sin(a.phase * 2) : 0;
      root.position.copy(a.position);
      if (name === "Rabbit") root.position.y += Math.max(0, stride) * 0.18;
      root.rotation.set(0, a.angle, (1 - fade) * 1.55);
      root.scale.setScalar(size * fade);
      root.updateMatrix();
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
      const head = tall ? 1.16 : thick ? 0.79 : 0.88;
      const body = tall ? 0.77 : 0.62;
      const width = thick ? 0.43 : 0.29;
      shape(coat, 0, body, 0, width, thick ? 0.46 : 0.32, 0.7);
      if (tall) shape(coat, 0, 0.95, 0.47, 0.19, 0.42, 0.2, 0.46);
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
            1.57,
            0.6,
            0.039,
            0.29,
            0.04,
            0,
            -side * 0.48,
          );
          shape("#694027", side * 0.18, 1.67, 0.6, 0.03, 0.15, 0.03);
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
      if (name === "Dog") shape("#e52e23", 0, 0.74, 0.57, 0.3, 0.07, 0.27);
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
    for (let i = 0; i < 24; i++) {
      const t = world.time + i * 7;
      const x =
        32 * Math.round((world.player.x - i * 13) / 32) + i * 13 + Math.sin(t);
      const z =
        32 * Math.round((world.player.z - i * 7) / 32) + i * 7 + Math.cos(t);
      const y = height(x, z);
      if (y < 0.25) continue;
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
      args={[undefined, undefined, 900]}
      frustumCulled={false}
    >
      <dodecahedronGeometry args={[1]} />
      <meshLambertMaterial flatShading />
    </instancedMesh>
  );
}
