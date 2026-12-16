import Events from "./Events.jsx";
import Village from "./Village";
import { updates } from "./frontier";
import { updateEvents } from "./events";
import Resources from "./Resources";
import Steed from "./Steed";
import Landmarks from "./Landmarks";
import { useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { advance } from "./simulation";
import Hunt from "./Hunt";
import Fauna from "./Fauna";
import Land from "./Land";
import Water from "./Water";
import Atmosphere from "./Atmosphere";
import Player from "./Player";

export default function Meadow({ world }) {
  const { camera, setDpr } = useThree();
  const performanceSample = useRef({ elapsed: 0, frames: 0 });
  useFrame((_, dt) => {
    if (world.mode !== "play") return;
    const step = Math.min(dt, 0.1);
    advance(world, step);
    updateEvents(world, step);
    updates(world, step);
    const stats = performanceSample.current;
    stats.elapsed += dt;
    stats.frames++;
    if (stats.elapsed > 3) {
      const fps = stats.frames / stats.elapsed;
      if (fps < 32 && !world.low) {
        world.low = true;
        setDpr(0.85);
      }
      if (fps > 55 && world.low) {
        world.low = false;
        setDpr(Math.min(1.5, window.devicePixelRatio));
      }
      stats.frames = stats.elapsed = 0;
    }
  }, -3);
  useFrame(() => {
    if (world.mode === "play") world.sound?.update(camera);
  });
  return (
    <>
      <Hunt world={world} />
      <Events world={world} />
      <Village world={world} />
      <Resources world={world} />
      <Steed world={world} />
      <Fauna world={world} />
      <Player world={world} />
      <Atmosphere world={world} />
      <Land world={world} />
      <Landmarks world={world} />
      <Water world={world} />
    </>
  );
}
