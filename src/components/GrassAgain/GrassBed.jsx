import { DoubleSide, Matrix4, Vector3 } from "three";
import { useControls } from "leva";
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import vertexShader from "./grassShaders/vertexShader.glsl?raw";
import fragmentShader from "./grassShaders/fragmentShader.glsl?raw";
import { noiseFract } from "./utils";

const GrassBed = ({ scale }) => {
  const meshRef = useRef();
  const PARAMS = useControls("GrassBed", {
    gridSize: {
      value: 0.1,
      min: 0.1,
      max: 5,
    },
  });

  const uniforms = useMemo(
    () => ({
      u_rand: {
        value: (Math.random() - 0.5) * 2,
      },
      u_time: {
        value: 0.0,
      },
      fogColor: {
        value: new Vector3(1.0, 1.0, 1.0),
      },
      fogNear: {
        value: 20,
      },
      fogFar: {
        value: 300,
      },
    }),
    []
  );
  const count = Math.floor((scale * scale) / PARAMS.gridSize);
  useEffect(() => {
    const mesh = meshRef.current;
    const matrix = new Matrix4();
    for (let i = 0; i < count; i++) {
      const x = (Math.random() - 0.5) * scale;
      const z = (Math.random() - 0.5) * scale;
      matrix.setPosition(x, noiseFract(x, z) + 0.75, z);
      mesh.setMatrixAt(i, matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [count, scale]);

  useFrame(({ clock }) => {
    meshRef.current.material.uniforms.u_time.value = clock.elapsedTime;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]}>
      <planeGeometry args={[0.25, 1, 1, 6]} />
      <shaderMaterial
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        uniforms={uniforms}
        side={DoubleSide}
      />
    </instancedMesh>
  );
};

export default GrassBed;
