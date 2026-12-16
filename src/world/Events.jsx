import { useRef, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { Color, Matrix4, Object3D } from "three";
import { drawGiant, grove } from "./giants";
import { height } from "./terrain";

const { sin, cos, max, PI } = Math;
const shapes = ["ball", "log", "gem", "box", "star", "ring"];

// Animated anatomy and scenery share six draw calls. Geometry and scratch
// matrices survive each frame, including event changes and photo mode.
function batch() {
  const root = new Object3D(),
    piece = new Object3D(),
    matrix = new Matrix4();
  const colors = new Map();
  const b = { root, meshes: {} };
  for (const shape of shapes) {
    b[shape] = (color, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) => {
      const mesh = b.meshes[shape];
      if (mesh.count >= mesh.instanceMatrix.count) return;
      piece.position.set(x, y, z);
      piece.rotation.set(rx, ry, rz);
      piece.scale.set(sx, sy, sz);
      piece.updateMatrix();
      matrix.multiplyMatrices(root.matrix, piece.matrix);
      mesh.setMatrixAt(mesh.count, matrix);
      if (!colors.has(color)) colors.set(color, new Color(color));
      mesh.setColorAt(mesh.count++, colors.get(color));
    };
  }
  return b;
}

function drawEvent(b, w, e, g) {
  const t = e.elapsed;
  const { x, z, id } = e;
  const floor = (px, pz) => max(w.waterLevel, height(px, pz));
  if (id === "island") {
    const island = w.platforms.find((p) => p.id === "island");
    if (!island) return;
    const y = island.y;
    b.log("#60924a", x, y - 0.39, z, 6, 0.39, 6);
    b.gem("#645868", x, y - 5, z, 5.8, 4.6, 5.8);
    b.log("#60924a", x, y - 1.4, z, 6, 1, 6);
    b.root.position.set(x, y, z);
    b.root.updateMatrix();
    grove(b, 0, 6, t, true);
    if (!e.cache)
      b.star("#ffe782", 0, 1.32 + sin(t) * 0.22, 0, 0.72, 1, 0.72, 0, t);
  }
  if (id === "gravity") {
    for (const p of w.platforms) {
      if (!p.id?.startsWith("shard-")) continue;
      b.log("#83757e", p.x, p.y - 0.37, p.z, p.radius, 0.37, p.radius);
      b.gem("#5b526b", p.x, p.y - 1.85, p.z, 1.6, 1.84, 1.6, 0, t * 0.12);
      if (p.y > 12) {
        b.log("#866045", p.x, p.y + 1, p.z, 0.17, 1, 0.17);
        b.gem("#68b974", p.x, p.y + 2, p.z, 1.18, 1.85, 1.18);
      }
    }
    for (let i = 0; i < 45; i++) {
      const a = i * 2.4 + t * 1.52;
      const h = (i * 7.31 + t * 3) % 14;
      b.star(
        "#ffd564",
        g.x + cos(a) * 5,
        h,
        g.z + sin(a) * 5,
        0.07,
        0.41,
        0.07,
        0,
        a,
        0.47,
      );
    }
  }
  if (id === "meteor") {
    for (const p of e.points) {
      const time = p.impact - t;
      if (time > 2 || time < -3) continue;
      if (time > 0) {
        for (let j = 0; j < 14; j++) {
          const u = time + j * 0.053,
            r = 0.75 - j * 0.052;
          b.star(
            j < 3 ? "#fff5ba" : "#ff914a",
            p.x + u * 13,
            p.y + u * 18,
            p.z,
            r,
            r * 2,
            r,
            0,
            0,
            -0.62,
          );
        }
      } else {
        const r = 0.2 - time * 1.2;
        b.ring("#ffd865", p.x, p.y + 0.14, p.z, r, r, 0.18, PI / 2);
        b.gem("#4c475c", p.x, p.y, p.z, 0.87, 0.71, 0.83);
        for (let j = 0; j < 11; j++) {
          b.star(
            "#ffc467",
            p.x + sin(j * 2.4) * r,
            p.y + max(0, -time * (4 - time * -1.85)),
            p.z + cos(j * 2.4) * r,
            0.07,
            0.18,
            0.07,
          );
        }
      }
    }
  }
  if (id === "bloom")
    for (const [i, p] of e.points.entries()) {
      const py = p.y + 1.12;
      b.log("#417946", p.x, py - 0.6, p.z, 0.045, 0.7, 0.045);
      for (let j = 0; j < 7; j++) {
        const a = (j * 2 * PI) / 7;
        b.gem(
          i < 6 ? "#cd94ff" : "#ff9bb8",
          p.x + sin(a) * 0.32,
          py + 0.18,
          p.z + cos(a) * 0.32,
          0.23,
          0.16,
          0.39,
          -0.49,
          a,
        );
      }
      b.star("#fff18b", p.x, py + 0.17, p.z, 0.27, 0.23, 0.27);
    }
  if (id === "aurora")
    for (const [i, p] of e.points.entries()) {
      b.log("#2a8b94", p.x, p.y - 0.1, p.z, p.radius, 0.1, p.radius);
      b.star(
        "#8cfffc",
        p.x,
        p.y + 0.22 + 0.15 * sin(i + t * 2),
        p.z,
        0.14,
        0.16,
        0.14,
      );
    }
  if (id === "rift")
    for (let i = 0; i < 5; i++) {
      const r = 4 + sin(t + i) * 2 + i * 1.4;
      b.ring(
        i % 2 ? "#96ffec" : "#d0acff",
        x,
        6,
        z,
        r,
        r,
        r,
        t * 0.18 + i,
        t * 0.2 + i,
      );
    }
  if (g.name === "Dreamwalker") {
    for (let i = 0; i < 56; i++) {
      const a = i * 2.4,
        r = 8 + sin(i * 4) * 6;
      const px = g.x + r * sin(a),
        pz = g.z + r * cos(a);
      const h = 1.25 + sin(i + t) * 0.85;
      b.log("#7542b9", px, floor(px, pz) + h * 0.5, pz, 0.12, h * 0.5, 0.12);
      b.star(
        id === "blood" ? "#fb507e" : "#ba9afb",
        px,
        floor(px, pz) + h,
        pz,
        0.46,
        0.32,
        0.46,
      );
    }
  }
  if (id === "blood") {
    // A spectral procession spirals around the Dreamwalker.
    for (let i = 0; i < 5; i++) {
      const angle = (i * 2 * PI) / 5 + t * 0.17;
      const px = g.x + sin(angle) * 12,
        pz = g.z + cos(angle) * 12;
      b.root.position.set(px, floor(px, pz) + 0.37 + 0.18 * sin(i + t * 3), pz);
      b.root.rotation.y = angle + PI / 2;
      b.root.scale.setScalar(0.29);
      b.root.updateMatrix();
      drawGiant(b, { name: "Crystal Stag" }, t + i);
    }
    b.root.scale.setScalar(1);
  }
  if (id === "awakening") {
    const r = (t * 7) % 15;
    for (let i = 0; i < 36; i++) {
      const px = g.x + cos(i * 2.4) * r,
        pz = g.z + sin(i * 2.4) * r;
      const scale = 0.32 * (1 - r / 15);
      b.gem(
        "#ac9c6c",
        px,
        floor(px, pz) + scale * (1 + sin(t * 9 + i)),
        pz,
        scale,
        scale,
        scale,
        0,
        i,
        t,
      );
    }
  }
}

export default function Events({ world }) {
  const group = useRef();
  const b = useMemo(batch, []);
  useFrame(() => {
    const e = world.event,
      g = world.giants[0];
    group.current.visible =
      !!e &&
      !!g &&
      Math.hypot(world.player.x - e.x, world.player.z - e.z) < 145;
    if (!group.current.visible) return;
    for (const mesh of Object.values(b.meshes)) mesh.count = 0;
    b.root.position.set(g.x, g.y, g.z);
    b.root.rotation.y = g.yaw;
    b.root.updateMatrix();
    drawGiant(b, g, e.elapsed);
    b.root.position.set(0, 0, 0);
    b.root.rotation.y = 0;
    b.root.updateMatrix();
    drawEvent(b, world, e, g);
    for (const mesh of Object.values(b.meshes)) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  });
  return (
    <group ref={group}>
      {shapes.map((shape, i) => (
        <instancedMesh
          key={shape}
          args={[undefined, undefined, 384]}
          frustumCulled={false}
          castShadow={i < 4}
          receiveShadow={i < 4}
          ref={(mesh) => {
            b.meshes[shape] = mesh;
          }}
        >
          {shape === "ball" && <sphereGeometry args={[1, 12, 8]} />}
          {shape === "gem" && <octahedronGeometry />}
          {shape === "log" && <cylinderGeometry args={[1, 1, 2, 12]} />}
          {shape === "star" && <octahedronGeometry />}
          {shape === "box" && <boxGeometry args={[2, 2, 2]} />}
          {shape === "ring" && <torusGeometry args={[1, 0.018, 6, 64]} />}
          {i < 4 ? (
            <meshStandardMaterial flatShading />
          ) : (
            <meshBasicMaterial toneMapped={false} />
          )}
        </instancedMesh>
      ))}
    </group>
  );
}
