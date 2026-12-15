import Journal from "./world/Journal";
import { gather } from "./world/forage";
import { loadCamp } from "./world/supplies";
import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { createWorld, advance } from "./world/simulation";
import { interact } from "./world/expedition";
import { soundscape } from "./world/sound";
import Meadow from "./world/Meadow";
import Hud from "./world/Hud";
import PhotoLens from "./world/PhotoLens";
import Menu from "./world/Menu";

const Lab = lazy(() => import("./Lab"));

function Wildlands() {
  const [world] = useState(() => {
    const w = createWorld();
    loadCamp(w);
    advance(w, 0);
    return w;
  });
  const [mode, setMode] = useState("home");
  const go = useCallback(
    (next) => {
      world.cancelAim?.();
      world.release?.();
      world.looking = false;
      world.hidePlayer = false;
      if (next === "play") {
        world.begun = true;
        if (window.AudioContext) world.sound ??= soundscape(world);
        world.sound?.resume();
      } else world.sound?.pause();
      world.mode = next;
      setMode(next);
    },
    [world],
  );

  useEffect(() => {
    function press(e) {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const { keys, mode } = world;
      if (e.code === "Escape") {
        if (mode === "pack" || mode === "camp") go("play");
        else if (mode === "keys") go(world.begun ? "pause" : "home");
        else if (mode === "photo" || mode === "pause") go("play");
        else if (mode === "play") go("pause");
        return;
      }
      if (e.target.closest?.("input,textarea,select")) return;
      if (mode === "photo" && e.code === keys.photo) {
        go("play");
        return;
      }
      if ((mode === "pack" || mode === "camp") && e.code === keys.pack) {
        go("play");
        return;
      }
      if (mode !== "play") return;
      if (e.code === keys.pack) go("pack");
      if (e.code === keys.ride) world.toggleRide();
      if (e.code === keys.collect) gather(world);
      if (e.code === keys.photo) go("photo");
      if (e.code === keys.bow) world.toggleBow();
      if (e.code === keys.interact) world.useSite();
      if (e.code === keys.reverse) world.turn += Math.PI;
      if (e.code === keys.look) world.looking = true;
      if (e.code === keys.mute) world.muted = !world.muted;
    }
    function up(e) {
      if (e.code === world.keys.look) world.looking = false;
    }
    function blur() {
      if (world.mode === "play") go("pause");
    }
    world.useSite = () => {
      interact(world);
      if (
        world.nearest?.kind === "Camp" &&
        world.safe &&
        world.saved === world.nearest &&
        Math.hypot(
          world.player.x - world.nearest.x,
          world.player.z - world.nearest.z,
        ) <= 5
      )
        go("camp");
    };
    world.toggleRide = () => {
      world.cancelAim?.();
      world.mounted = !world.mounted;
      world.rideYaw = world.heading ?? 0;
      world.message = world.mounted ? "Moonstride summoned" : "Dismounted";
      world.until = world.time + 1.5;
      world.sound?.chime(world.mounted ? 620 : 380);
    };
    world.toggleBow = () => {
      world.cancelAim?.();
      world.equipped = !world.equipped;
    };
    window.addEventListener("keydown", press);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", press);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
      world.sound?.dispose();
    };
  }, [go, world]);

  return (
    <>
      <Canvas camera={{ fov: 58, near: 0.05, far: 450 }} dpr={[1, 1.5]}>
        <Meadow world={world} />
        {mode === "photo" && <PhotoLens world={world} />}
      </Canvas>
      {mode === "pack" || mode === "camp" ? (
        <Journal world={world} go={go} />
      ) : mode === "play" ? (
        <Hud world={world} go={go} />
      ) : (
        <Menu world={world} mode={mode} go={go} />
      )}
    </>
  );
}

export default function App() {
  if (new URLSearchParams(location.search).has("lab")) {
    return (
      <Suspense fallback={null}>
        <Lab />
      </Suspense>
    );
  }
  return <Wildlands />;
}
