import { useRef, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { Object3D, Color } from "three";
import { refresh } from "./forage";
import { height } from "./terrain";
import { updateMission } from "./contracts";

const colors = {
  Stardust: "#a1faff",
  Moonpetal: "#fda4ff",
  Herb: "#45ffac",
  Wood: "#eeb25f",
  Food: "#ff5250",
  Hide: "#ffe6ba",
  Artifact: "#ffdd47",
};
export default function Resources({ world }) {
  const mesh = useRef();
  const [piece, color] = useMemo(() => [new Object3D(), new Color()], []);
  useFrame(({ camera }, dt) => {
    if (world.mode === "play") {
      refresh(world);
      updateMission(world, Math.min(dt, 0.1), camera);
    }
    mesh.current.visible = world.mode !== "photo";
    let count = 0;
    for (const node of [...world.drops, ...(world.nodes || [])]) {
      const { x, z, key, id } = node;
      const dist = Math.hypot(world.player.x - x, world.player.z - z);
      if (
        world.harvested.has(id) ||
        dist > (world.effects.vision ? 54 : 24) ||
        count >= 510
      )
        continue;
      const y =
        (node.y ?? Math.max(world.waterLevel, height(x, z))) +
        0.84 +
        0.08 * Math.sin(x + world.time * 2);
      piece.position.set(x, y, z);
      piece.rotation.set(0, world.time + z, key === "Wood" ? 1.2 : 0);
      piece.scale.setScalar(node === world.pickup ? 1.4 : 1);
      piece.scale.x *= 0.105;
      piece.scale.z *= 0.105;
      piece.scale.y *= key === "Food" ? 0.12 : 0.2;
      piece.updateMatrix();
      mesh.current.setMatrixAt(count, piece.matrix);
      mesh.current.setColorAt(count++, color.set(colors[key] || "#e079ff"));
    }
    mesh.current.count = count;
    mesh.current.instanceMatrix.needsUpdate = true;
    if (mesh.current.instanceColor)
      mesh.current.instanceColor.needsUpdate = true;
  });
  return (
    <instancedMesh
      ref={mesh}
      args={[undefined, undefined, 512]}
      frustumCulled={false}
    >
      <octahedronGeometry />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  );
}
