import { useFrame } from "@react-three/fiber";
import { advance } from "./simulation";
import Hunt from "./Hunt";
import Fauna from "./Fauna";
import Land from "./Land";
import Water from "./Water";
import Atmosphere from "./Atmosphere";
import Player from "./Player";

export default function Meadow({ world }) {
  useFrame((_, dt) => advance(world, Math.min(dt, 0.1)), -3);
  return (
    <>
      <Hunt world={world} />
      <Fauna world={world} />
      <Player world={world} />
      <Atmosphere world={world} />
      <Land world={world} />
      <Water world={world} />
    </>
  );
}
