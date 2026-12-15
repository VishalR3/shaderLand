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
        if (mode === "keys") go(world.begun ? "pause" : "home");
        else if (mode === "photo" || mode === "pause") go("play");
        else if (mode === "play") go("pause");
        return;
      }
      if (e.target.closest?.("input,textarea,select")) return;
      if (mode === "photo" && e.code === keys.photo) {
        go("play");
        return;
      }
      if (mode !== "play") return;
      if (e.code === keys.photo) go("photo");
      if (e.code === keys.bow) world.toggleBow();
      if (e.code === keys.interact) interact(world);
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
      {mode === "play" ? (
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
