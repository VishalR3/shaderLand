import { useFrame } from "@react-three/fiber";
import { memo, useRef, useState } from "react";
import { distance } from "./expedition";
import { height } from "./terrain";

function Beam({ at, size, tint = "#694534", angle = 0 }) {
  return (
    <mesh position={at} rotation-z={angle}>
      <boxGeometry args={size} />
      <meshLambertMaterial color={tint} />
    </mesh>
  );
}

function Camp({ site, detail, world }) {
  const fire = useRef();
  useFrame(() => {
    if (fire.current)
      fire.current.scale.y = 0.9 + 0.19 * Math.sin(world.time * 14);
  });
  return (
    <>
      <mesh position={[0, 1, 0]} rotation-y={Math.PI / 4}>
        <coneGeometry args={[2.25, 3.8, 4]} />
        <meshLambertMaterial color="#d06934" />
      </mesh>
      {detail && (
        <>
          <mesh position={[0, 0.81, 1.36]} rotation-y={Math.PI / 4}>
            <coneGeometry args={[0.95, 2.7, 4]} />
            <meshLambertMaterial color="#492e24" />
          </mesh>
          <group position={[-2.7, height(site.x - 2.7, site.z) - site.y, 0]}>
            {[0, 1].map((i) => (
              <group key={i} rotation-y={i * 1.57}>
                <Beam at={[0, 0.09, 0]} size={[1.22, 0.18, 0.24]} />
              </group>
            ))}
            <group ref={fire}>
              <mesh position-y={0.5}>
                <coneGeometry args={[0.39, 1.13, 6]} />
                <meshBasicMaterial color="#ff7825" />
              </mesh>
              <mesh position-y={0.34}>
                <coneGeometry args={[0.42, 0.64, 5]} />
                <meshBasicMaterial color="#ffdd6f" />
              </mesh>
            </group>
          </group>
        </>
      )}
      <Beam at={[1.94, 1.65, 0]} size={[0.09, 5.2, 0.09]} />
      <Beam at={[2.55, 3.87, 0]} size={[1.22, 0.69, 0.07]} tint="#ffcd56" />
    </>
  );
}

const Site = memo(function Site({ site, detail, world }) {
  return (
    <group position={[site.x, site.y, site.z]}>
      {site.kind === "Camp" ? (
        <Camp {...{ site, detail, world }} />
      ) : site.kind === "Lookout" ? (
        <>
          {[-1, 1].flatMap((x) =>
            [-1, 1].map((z) => (
              <Beam key={x + ":" + z} at={[x, 1.8, z]} size={[0.28, 7, 0.28]} />
            )),
          )}
          <Beam at={[0, 4, 0]} size={[3.1, 0.28, 3.1]} />
          {detail &&
            [-1, 1].map((i) => (
              <Beam
                key={i}
                at={[0, 2, 1]}
                size={[0.2, 4.4, 0.19]}
                angle={i * 0.53}
              />
            ))}
          <mesh position-y={5.92} rotation-y={Math.PI / 4}>
            <coneGeometry args={[2.5, 1.5, 4]} />
            <meshLambertMaterial color="#205459" />
          </mesh>
        </>
      ) : (
        <>
          {[-1, 1].map((i) => (
            <Beam
              key={i}
              at={[1.65 * i, 1, 0]}
              size={[0.94, 5, 1.2]}
              tint="#878576"
            />
          ))}
          <Beam at={[0, 3.56, 0]} size={[4.7, 0.72, 1.5]} tint="#aaa285" />
          {detail && (
            <Beam
              at={[2.7, 0.1, 1.6]}
              size={[1.34, 1.4, 1.2]}
              angle={0.3}
              tint="#838470"
            />
          )}
        </>
      )}
    </group>
  );
});

export default function Landmarks({ world }) {
  const [visible, setVisible] = useState([]);
  const last = useRef("");
  useFrame(() => {
    const { player, sites, low } = world;
    const key = [
      Math.round(player.x / 6),
      Math.round(player.z / 6),
      world.tile,
      low,
    ].join(":");
    if (key === last.current) return;
    last.current = key;
    setVisible(
      sites
        .filter((s) => distance(player, s) < 115)
        .map((site) => ({
          site,
          detail: distance(player, site) < (low ? 29 : 53),
        })),
    );
  });
  return visible.map((props) => (
    <Site key={props.site.id} {...props} world={world} />
  ));
}
