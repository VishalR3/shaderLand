import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import {
  Color,
  DoubleSide,
  Matrix4,
  Object3D,
  SRGBColorSpace,
  TextureLoader,
} from "three";
import { distance } from "./expedition";
import { height } from "./terrain";

// Batch the district by geometry across plots. One full bridge costs the
// same number of draws as a single board in the cabin wall.
function Batch({ pieces, children, luminous = false }) {
  const ref = useRef();
  useLayoutEffect(() => {
    const mesh = ref.current;
    const color = new Color();
    pieces.forEach(({ matrix, tint }, i) => {
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, color.set(tint));
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [pieces]);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, pieces.length]}>
      {children}
      {luminous ? <meshBasicMaterial /> : <meshLambertMaterial flatShading />}
    </instancedMesh>
  );
}

function layout(world, towns) {
  const boxes = [],
    roofs = [],
    gems = [],
    portals = [],
    frames = [];
  const transform = new Object3D();
  const local = new Object3D();
  function orient(at, yaw) {
    transform.position.set(at.x, at.y, at.z);
    transform.rotation.y = yaw;
    transform.updateMatrix();
  }
  function add(batch, x, y, z, width, h, depth, tint, yaw = 0) {
    local.position.set(x, y, z);
    local.scale.set(width, h, depth);
    local.rotation.y = yaw;
    local.updateMatrix();
    batch.push({
      matrix: new Matrix4().multiplyMatrices(transform.matrix, local.matrix),
      tint,
    });
  }
  const timber = "#713c2e",
    oak = "#ba7946",
    trim = "#ffd384",
    teal = "#24606a";
  const box = (...args) => add(boxes, ...args);
  const gem = (x, y, z, r, c) => add(gems, x, y, z, r, r * 1.5, r, c);
  for (const town of towns) {
    for (const plot of town.plots) {
      const { kind } = plot;
      if (kind === "Bridge") {
        plot.steps.forEach((s, i) => {
          orient(s, plot.yaw);
          box(0, -0.105, 0, 2.38, 0.21, 1.34, i % 2 ? oak : "#9b5e38");
          if (i % 3 === 0)
            for (const side of [-1, 1]) {
              box(side * 1.13, -2.9, 0, 0.18, 7, 0.18, timber);
              box(side * 1.13, 0.62, 0, 0.22, 0.11, 0.22, trim);
            }
        });
        continue;
      }
      const yaw = Math.atan2(town.x - plot.x, town.z - plot.z);
      orient(plot, yaw);
      if (kind === "Portal") {
        portals.push({ ...plot, yaw });
        for (const side of [-1, 1]) {
          box(side * 1.33, 1.22, 0, 0.36, 3.65, 0.52, teal);
          gem(side * 1.33, 3.28, 0, 0.25, "#74fdeb");
        }
        continue;
      }
      if (kind === "Garden") {
        box(0, -0.17, 0, 3, 0.68, 3, "#743f27");
        const h = 0.32 + town.growth / 100;
        for (const x of [-1, 0, 1])
          for (const z of [-1, 0, 1]) {
            box(x, 0.17 + h / 2, z, 0.13, h, 0.13, "#688638");
            box(x, 0.2 + h * 0.65, z, 0.63, 0.23, 0.43, "#94c34e", x + z);
            gem(
              x,
              0.18 + h,
              z,
              0.17,
              town.growth >= 60 ? "#ff9139" : "#fff3b7",
            );
          }
        continue;
      }
      if (kind === "Sanctuary") {
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4,
            x = Math.cos(a) * 1.7,
            z = Math.sin(a) * 1.7;
          box(x, 0.24, z, 0.41, 1.53, 0.41, teal, a);
          gem(x, 1.16, z, 0.16, "#ffbdff");
        }
        gem(0, 1.85, 0, 0.56, "#d1a6ff");
        continue;
      }
      const tower = kind === "Tower",
        open = kind === "Stable" || kind === "Market";
      const h = tower ? 5.4 : 2.52;
      if (!open) {
        box(
          0,
          h / 2 - 0.36,
          0,
          2.5,
          h + 0.72,
          2.5,
          kind === "Workshop" ? "#9e7463" : "#e7bd88",
        );
        box(-0.75, 0.86, 1.27, 0.7, 1.86, 0.08, timber);
        box(-0.55, 0.88, 1.32, 0.09, 0.09, 0.06, trim);
        for (const side of [-1, 1])
          box(side * 1.26, 1.48, 0, 0.07, 0.8, 1, trim);
      }
      for (const x of [-1.23, 1.23])
        for (const z of [-1.23, 1.23])
          box(x, h / 2 - 0.36, z, 0.2, h + 0.88, 0.2, timber);
      box(0, h, 0, 3.24, 0.2, 3.24, timber);
      const roof =
        kind === "Market"
          ? "#d34c3b"
          : tower
            ? teal
            : kind === "Cabin"
              ? "#b7523a"
              : "#4b637e";
      add(roofs, 0, h + 0.68, 0, 2.43, 1.27, 2.43, roof, Math.PI / 4);
      gem(0, h + 1.37, 0, 0.14, "#ffe2a1");
      if (tower) {
        for (const x of [-0.67, 0, 0.67])
          box(x, h - 0.76, 1.27, 0.43, 0.84, 0.08, trim);
        box(0, h + 1.91, 0, 0.07, 1.4, 0.07, timber);
        box(0.43, h + 2.38, 0, 0.84, 0.45, 0.06, "#df5635");
      }
      if (kind === "Market") {
        box(0, 0.34, 0.76, 2.2, 0.98, 0.68, oak);
        for (let i = -2; i <= 2; i++) {
          box(
            i * 0.58,
            h - 0.22,
            1.47,
            0.58,
            0.45,
            0.1,
            i % 2 ? trim : "#c53b34",
          );
          gem(i * 0.42, 1, 0.76, 0.18, i % 2 ? "#f89042" : "#a5e670");
        }
      }
      if (kind === "Stable") {
        box(0, 0.83, 1.25, 2.55, 0.18, 0.15, oak);
        box(0, 1.1, 0, 0.75, 0.75, 1.7, "#435588");
        box(0, 1.65, 0.66, 0.51, 1.2, 0.5, "#435588");
        box(0, 2, 0.94, 0.53, 0.43, 0.9, "#465d87");
        for (const side of [-1, 1]) {
          box(side * 0.23, 0.47, 0, 0.2, 1, 0.24, "#435588");
          gem(side * 0.26, 2.04, 0.98, 0.057, "#61ffeb");
        }
      }
      if (kind === "Workshop") {
        box(0.7, 3.21, -0.52, 0.66, 1.92, 0.66, timber);
        box(0.7, 4.16, -0.52, 0.8, 0.25, 0.8, "#553b39");
        box(0.47, 1.2, 1.26, 0.92, 0.95, 0.07, "#fe7337");
        box(0.47, 1.18, 1.31, 0.6, 0.68, 0.07, "#ffcb50");
      }
      if (kind === "Cabin") {
        box(0.41, 1.52, 1.29, 1.39, 0.99, 0.12, timber);
        box(0.41, 0.82, 1.43, 1.16, 0.14, 0.43, oak);
        gem(0.42, 1.03, 1.48, 0.135, "#ffbd44");
        if (world.photos.length) frames.push({ ...plot, yaw });
      }
    }
    town.workers.forEach((job, i) => {
      const a = i * 2.3 + 0.4;
      const x = town.x + Math.sin(a) * 3.6,
        z = town.z + Math.cos(a) * 3.6;
      orient({ x, y: height(x, z), z }, a + Math.PI);
      const coat =
        { Grower: "#4c975b", Trader: "#bd533a", Artisan: "#425db3" }[job] ||
        teal;
      box(0, 0.78, 0, 0.54, 0.67, 0.4, coat);
      box(0, 1.32, 0, 0.43, 0.44, 0.43, "#ce8b61");
      box(0, 1.54, 0, 0.8, 0.09, 0.75, trim);
      add(roofs, 0, 1.72, 0, 0.38, 0.34, 0.38, oak);
      for (const side of [-1, 1]) {
        box(side * 0.11, 1.37, 0.227, 0.054, 0.07, 0.035, "#331c1a");
        box(side * 0.345, 0.85, 0, 0.15, 0.46, 0.23, coat);
        box(side * 0.345, 0.56, 0, 0.14, 0.16, 0.2, "#ce8b61");
        box(side * 0.15, 0.24, 0, 0.2, 0.51, 0.24, timber);
      }
    });
  }
  for (const site of world.sites) {
    if (
      site.kind === "Ruins" &&
      world.decoded.has(site.id) &&
      distance(site, world.player) < 105
    )
      portals.push({ ...site, yaw: 0 });
  }
  return { boxes, roofs, gems, portals, frames, photo: world.photos.at(-1) };
}

function Gallery({ frames, photo }) {
  const [texture, setTexture] = useState(null);
  useEffect(() => {
    if (!photo || !frames.length) return;
    let alive = true;
    const image = new TextureLoader().load(photo, (map) => {
      map.colorSpace = SRGBColorSpace;
      if (alive) setTexture(map);
    });
    return () => {
      alive = false;
      image.dispose();
      setTexture(null);
    };
  }, [photo, frames.length]);
  return (
    texture &&
    frames.map(({ x, y, z, yaw }, i) => (
      <group key={i} position={[x, y, z]} rotation-y={yaw}>
        <mesh position={[0.41, 1.52, 1.36]}>
          <planeGeometry args={[1.26, 0.82]} />
          <meshBasicMaterial map={texture} />
        </mesh>
      </group>
    ))
  );
}

function RuneGate({ world, gate }) {
  const ring = useRef();
  useFrame(() => {
    ring.current.rotation.z = world.time * 0.61;
    ring.current.scale.setScalar(1 + 0.05 * Math.sin(world.time * 3));
  });
  return (
    <group position={[gate.x, gate.y + 1.64, gate.z]} rotation-y={gate.yaw}>
      <mesh ref={ring}>
        <torusGeometry args={[1.09, 0.085, 5, 10]} />
        <meshBasicMaterial color="#83ffe3" />
      </mesh>
      <mesh>
        <circleGeometry args={[1.04, 16]} />
        <meshBasicMaterial
          color="#37cbd9"
          transparent
          opacity={0.34}
          side={DoubleSide}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

function Switches({ world }) {
  const pads = useRef([]);
  useFrame(() => {
    pads.current.forEach((ring, i) => {
      ring.visible = !!world.puzzle;
      if (!ring.visible) return;
      const p = world.puzzle.pads[i];
      const lit = world.puzzle.until[i] > world.time;
      ring.position.set(p.x, Math.max(p.y, world.waterLevel) + 0.32, p.z);
      ring.rotation.y = world.time * 0.4;
      ring.children[0].material.color.set(lit ? "#64ffe3" : "#ffcd58");
      ring.children[1].scale.y = lit
        ? 2
        : 0.45 + 0.1 * Math.cos(world.time * 4);
    });
  });
  return [0, 1].map((i) => (
    <group
      key={i}
      ref={(node) => {
        pads.current[i] = node;
      }}
    >
      <mesh rotation-x={-Math.PI / 2}>
        <torusGeometry args={[1.17, 0.085, 5, 8]} />
        <meshBasicMaterial />
      </mesh>
      <mesh position-y={0.45}>
        <octahedronGeometry args={[0.28]} />
        <meshBasicMaterial color="#fff5b9" />
      </mesh>
    </group>
  ));
}

export default function Village({ world }) {
  const [district, setDistrict] = useState(null);
  const previous = useRef({});
  useFrame(() => {
    const { player, tile, photos, decoded, districtRevision } = world;
    const photo = photos.at(-1);
    const towns = Object.values(world.towns).filter(
      (t) => distance(t, player) < 105,
    );
    const revision = [
      tile,
      districtRevision,
      decoded.size,
      ...towns.map(
        (t) => t.id + ":" + t.workers.length + ":" + Math.floor(t.growth / 15),
      ),
    ].join("|");
    if (
      previous.current.revision === revision &&
      previous.current.photo === photo
    )
      return;
    previous.current = { revision, photo };
    setDistrict(layout(world, towns));
  });
  return (
    <>
      <Switches world={world} />
      {district && (
        <>
          {district.boxes.length > 0 && (
            <Batch pieces={district.boxes}>
              <boxGeometry />
            </Batch>
          )}
          {district.roofs.length > 0 && (
            <Batch pieces={district.roofs}>
              <coneGeometry args={[1, 1, 4]} />
            </Batch>
          )}
          {district.gems.length > 0 && (
            <Batch pieces={district.gems} luminous>
              <octahedronGeometry />
            </Batch>
          )}
          {district.portals.map((gate, i) => (
            <RuneGate world={world} key={i} gate={gate} />
          ))}
          <Gallery frames={district.frames} photo={district.photo} />
        </>
      )}
    </>
  );
}
