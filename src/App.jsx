import { lazy, Suspense, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { createWorld } from "./world/simulation";
import Meadow from "./world/Meadow";
import Hud from "./world/Hud";

const Lab = lazy(() => import("./Lab"));

export default function App() {
  const [world] = useState(createWorld);
  if (new URLSearchParams(location.search).has("lab")) {
    return <Suspense fallback={null}><Lab /></Suspense>;
  }
  return (
    <>
      <Canvas camera={{ fov: 58, near: 0.05, far: 450 }} dpr={[1, 1.5]}>
        <Meadow world={world} />
      </Canvas>
      <Hud world={world} />
    </>
  );
}
