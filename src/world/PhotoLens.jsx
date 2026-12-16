import { photoTaken } from "./contracts";
import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  DepthTexture,
  ShaderMaterial,
  WebGLRenderTarget,
  Vector2,
} from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";

function savePhoto(canvas, world) {
  const print = document.createElement("canvas");
  print.width = 320;
  print.height = 180;
  const scale = Math.max(
    print.width / canvas.width,
    print.height / canvas.height,
  );
  print
    .getContext("2d")
    .drawImage(
      canvas,
      (320 - canvas.width * scale) / 2,
      (180 - canvas.height * scale) / 2,
      canvas.width * scale,
      canvas.height * scale,
    );
  world.photos = [
    ...world.photos.slice(-5),
    print.toDataURL("image/jpeg", 0.75),
  ];
  canvas.toBlob((blob) => {
    if (!blob) return;
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "Wildlands-" + Date.now() + ".png";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 5000);
  });
}

// Sample the depth written by the original materials so the custom grass and
// water shaders keep their actual silhouettes. Allocate only in photo mode.
export default function PhotoLens({ world }) {
  const lens = useRef();
  useEffect(() => {
    const target = new WebGLRenderTarget(1, 1, {
      depthTexture: new DepthTexture(1, 1),
    });
    const size = new Vector2();
    const material = new ShaderMaterial({
      uniforms: {
        picture: { value: target.texture },
        depthMap: { value: target.depthTexture },
        resolution: { value: size },
        focusDistance: { value: 5 },
        clipPlanes: { value: new Vector2() },
      },
      vertexShader: `
        varying vec2 vUv;
        void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}
      `,
      fragmentShader: `
        #include <packing>
        varying vec2 vUv;
        uniform sampler2D picture,depthMap;
        uniform float focusDistance;
        uniform vec2 resolution,clipPlanes;
        void main(){
          float z=-perspectiveDepthToViewZ(texture2D(depthMap,vUv).x,clipPlanes.x,clipPlanes.y);
          float radius=min(1.,abs(1.-focusDistance/z))*resolution.y*.012;
          vec3 sum=texture2D(picture,vUv).rgb;
          for(int i=1;i<=20;i++){
            float angle=float(i)*2.399963;
            vec2 delta=vec2(cos(angle),sin(angle))*sqrt(float(i)/20.);
            sum+=texture2D(picture,vUv+delta*radius/resolution).rgb;
          }
          gl_FragColor=vec4(sum/21.,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    const quad = new FullScreenQuad(material);
    lens.current = { quad, target, material, size };
    return () => {
      quad.dispose();
      target.dispose();
      material.dispose();
      world.savePhoto = false;
    };
  }, [world]);

  useFrame(({ gl, camera, scene }) => {
    if (world.focus && lens.current) {
      const { target, material, quad, size } = lens.current;
      gl.getDrawingBufferSize(size);
      target.setSize(size.x, size.y);
      material.uniforms.focusDistance.value = world.focus;
      material.uniforms.clipPlanes.value.set(camera.near, camera.far);
      gl.setRenderTarget(target);
      gl.render(scene, camera);
      gl.setRenderTarget(null);
      quad.render(gl);
    } else gl.render(scene, camera);
    if (world.savePhoto) {
      world.savePhoto = false;
      photoTaken(world, camera);
      savePhoto(gl.domElement, world);
    }
  }, 1);
  return null;
}
