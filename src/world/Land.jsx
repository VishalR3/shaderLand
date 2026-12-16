import { memo, useEffect, useMemo, useState } from "react";
import { useFrame } from "@react-three/fiber";
import {
  BufferAttribute, Color, ConeGeometry, CylinderGeometry, DodecahedronGeometry,
  DoubleSide, MathUtils, PlaneGeometry, ShaderMaterial, Sphere, UniformsLib, UniformsUtils, Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { height } from "./terrain";

import {latitude} from "./biomes";
import { climate, obstacles, randomStream, tileSize } from "./habitat";

function meadow(x, z) {
  return 0.5 + 0.25 * Math.sin(0.55 * x + z * 0.23) +
    0.25 * Math.sin(z * 0.78 - x * 0.42);
}

const leaves = new DodecahedronGeometry(1);
const wood = new CylinderGeometry(0.08, 0.24, 1, 7).toNonIndexed();
const pine = new ConeGeometry(1, 1, 7).toNonIndexed();

function paint(geometry, color) {
  const colors = new Float32Array(geometry.attributes.position.count * 3);
  for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i);
  geometry.setAttribute("color", new BufferAttribute(colors, 3));
  return geometry;
}

// Distant tiles share every perimeter vertex with their full-detail neighbors.
// Fan the boundary cells out from their center to avoid cracks at LOD seams.
function distantIndices(){
  const result=[], step=4, stride=tileSize+1;
  for(let z=0;z<tileSize;z+=step) for(let x=0;x<tileSize;x+=step){
    const a=z*stride+x,b=a+stride*step,c=b+step,d=a+step;
    if(x&&z&&x+step<tileSize&&z+step<tileSize){
      result.push(a,b,d,b,c,d);
      continue;
    }
    const center=a+(stride+1)*step/2;
    for(const [from,to,outer] of [[a,b,x===0],[b,c,z+step===tileSize],[c,d,x+step===tileSize],[d,a,z===0]]){
      const count=outer?step:1;
      const inc=(to-from)/count;
      for(let k=0;k<count;k++)result.push(center,from+k*inc,from+(k+1)*inc);
    }
  }
  return result;
}
const farIndices=distantIndices();

function grove(cx, cz,far) {
  const random = randomStream(cx, cz);
  const trees = [], parts = [];
  for (const { x,y,z,h,radius,zone,rock } of obstacles(cx,cz)) {
    if (rock) {
      parts.push(paint(leaves.clone().scale(radius, h, radius).translate(x,y,z), new Color(zone==="Badlands"?"#b5552e":zone==="Frostwood"?"#d5ebf4":"#817b72")));
      continue;
    }
    trees.push({ x, z });
    parts.push(paint(wood.clone().scale(1, h + 0.3, 1)
      .translate(x, y + h / 2 - 0.15, z), new Color("#734637")));
    if (zone === "Pinewood"||zone==="Frostwood") {
      for (let i = 0; i < 3; i++) {
        const r = h * (.39 - i * .066);
        parts.push(paint(pine.clone().scale(r,h*.86,r).translate(x,y+h*(.77+i*.27),z),
          new Color(zone==="Frostwood"?["#386373","#98c7d6","#edfaff"][i]:["#174639","#246148","#377455"][i])));
      }
      continue;
    }
    if (zone === "Savanna") {
      parts.push(paint(leaves.clone().scale(h*.85,h*.23,h*.72).translate(x,y+h,z),new Color("#95933b")));
      continue;
    }
    const hue = zone==="Autumn Grove"?.018+random()*.086:.21+random()*.07;
    for (let j = 0; j < 5; j++) {
      const angle = j * 2.4;
      const spread = j ? h * 0.29 : 0;
      const r = h * (0.28 + 0.11 * random());
      const crown = leaves.clone().rotateY(random() * 6)
        .scale(r, r * (j ? 0.83 : 1.14), r)
        .translate(x + spread * Math.sin(angle), y + h * (j ? 0.91 : 1.18),
          z + spread * Math.cos(angle));
      parts.push(paint(crown, new Color().setHSL(hue, .74, zone==="Autumn Grove"?.31+random()*.18:j ? 0.13 + random() * 0.068 : 0.22)));
    }
  }

  const ground = new PlaneGeometry(tileSize, tileSize, tileSize, tileSize)
    .rotateX(-Math.PI / 2).translate(cx, 0, cz);
  if(far)ground.setIndex(farIndices);
  const { position, normal } = ground.attributes;
  const colors = new Float32Array(position.count * 3);
  const green = new Color("#649546"), light = new Color("#a6b749");
  const straw = new Color("#d7a350"), moss = new Color("#306149");
  const ice=new Color("#dfedf9"),rust=new Color("#c47448"),maple=new Color("#b7913c");
  const sand = new Color("#e2be86"), color = new Color();
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), z = position.getZ(i);
    const y = height(x, z);
    position.setY(i, y);
    // Central differences on global coordinates make adjacent normals agree.
    normal.setXYZ(i, height(x - 0.5, z) - height(x + 0.5, z), 1,
      height(x, z - 0.5) - height(x, z + 0.5));
    const c = climate(x,z);
    const belt=latitude(x,z);
    color.copy(green).lerp(light, meadow(x, z))
      .lerp(c > 0 ? straw : moss, MathUtils.smoothstep(Math.abs(c), .34, .76))
      .lerp(belt<0?ice:c>.02?rust:maple, MathUtils.smoothstep(Math.abs(belt),.54,.75))
      .lerp(sand, 1 - MathUtils.smoothstep(y, 0.06, 0.42));
    for (const tree of trees) {
      const d2 = (tree.x - x) ** 2 + (tree.z - z) ** 2;
      if (d2 < 12) color.multiplyScalar(0.33 + d2 * 0.055);
    }
    color.toArray(colors, i * 3);
  }
  ground.setAttribute("color", new BufferAttribute(colors, 3));
  return parts.length ? mergeGeometries([ground.toNonIndexed(), ...parts]) : ground;
}

const Hill = memo(function Hill({ x, z,far }) {
  const geometry = useMemo(() => grove(x, z,far), [x, z,far]);
  // Fiber leaves primitive geometry disposal to its owner.
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh castShadow={!far} receiveShadow>
      <primitive object={geometry} attach="geometry" />
      <meshLambertMaterial vertexColors />
    </mesh>
  );
});

const trailLength = 7;
const vertexShader = /* glsl */ `
  uniform vec3 player, sun;
  uniform vec3 trail[${trailLength}];
  uniform float age;
  uniform float time, wind, day, rain;
  attribute vec4 root;
  varying vec3 tint;
  #include <fog_pars_vertex>

  void main() {
    vec2 delta = root.xz - player.xz;
    float dist = length(delta);
    float fade = 1.0 - smoothstep(21., 31., dist);
    float contact = (1. - smoothstep(.1, 1.05, dist)) *
      (1. - smoothstep(.45, 1.2, abs(root.y - player.y)));
    vec2 away = delta / max(.05, dist);
    // Older footprints release the blades gradually. Skip history outside
    // the distance the character can cover during the recovery time.
    if (dist < 10.) {
      for (int i = 0; i < ${trailLength}; i++) {
        vec2 offset = root.xz - trail[i].xz;
        float d = length(offset);
        float pressure = (1. - smoothstep(.1, .87, d)) *
          (1. - (float(i) + age) / float(${trailLength}));
        if (pressure > contact) {
          contact = pressure;
          away = offset / max(.05, d);
        }
      }
    }
    float wave = sin(dot(root.xz, vec2(.79, .41)) - time * 2.7);
    float gust = sin(dot(root.xz, vec2(.29, -.56)) - time * 1.67);
    float bend = (.07 + .32 * wind) * (.6 + .45 * wave + .35 * gust);
    float angle = root.w * 115.0;
    mat2 turn = mat2(cos(angle), sin(angle), -sin(angle), cos(angle));
    vec3 p = position;
    p.xz = turn * p.xz;
    p.xz += p.y * p.y * (vec2(bend, bend * .32) + away * contact * .94);
    p.y *= (1.0 - .67 * contact) * (1.0 - bend * bend);
    p *= (.35 + .27 * root.w) * fade;
    float patchTone = .5 + .25 * sin(.55 * root.x + .23 * root.z)
                         + .25 * sin(.78 * root.z - .42 * root.x);
    vec3 tip = mix(vec3(.17,.52,.092), vec3(.74,.81,.13), .65 * patchTone + .35 * root.w);
    tint = mix(vec3(.043,.135,.027), tip, position.y);
    float climate = sin(root.x * .023 + .75 * sin(root.z * .021));
    tint *= mix(vec3(1.), climate > 0. ? vec3(1.65,.76,.46) : vec3(.35,.62,.84),
                smoothstep(.34,.76,abs(climate)));
    float belt=sin(root.z*.016+.21*sin(root.x*.04));
    vec3 seasonal=belt<0.?vec3(.55,.76,.9):climate>.02?vec3(.62,.25,.05):vec3(.69,.31,.03);
    tint=mix(tint,seasonal*(.35+position.y),smoothstep(.54,.75,abs(belt)));
    #ifdef FLOWERS
      if (position.y > 1.0) tint = root.w > .78 ? vec3(.79,.36,1.)
        : (root.w < .39 ? vec3(1.,.56,.02) : vec3(1.,.975,.87));
    #endif
    tint *= mix(vec3(.059,.089,.19), vec3(1.05,1.,.91), day)
            * (.66 + .34 * max(0., sun.y) + .09 * gust - .22 * rain);
    vec4 mvPosition = viewMatrix * vec4(root.xyz + p, 1.);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`;

const fragmentShader = /* glsl */ `
  varying vec3 tint;
  #include <fog_pars_fragment>
  void main() {
    gl_FragColor = vec4(tint, 1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }`;

// One tuft has three tapered blades, with the tips bent independently.
const blades = new Float32Array([
  -.09,0,0, .09,0,0, -.29,.86,.05,
  0,0,-.1, 0,0,.1, .03,1.,.26,
  -.07,0,.07, .07,0,-.07, .32,.77,-.08,
]);
const flowers = new Float32Array([
  -.025,0,0, .025,0,0, 0,1.13,0,
  0,0,-.025, 0,0,.025, 0,1.13,0,
  -.13,1.26,0, .13,1.26,0, 0,1.04,0,
  0,1.26,-.13, 0,1.26,.13, 0,1.04,0,
  -.14,1.21,0, 0,1.21,.14, .14,1.21,0,
  -.14,1.21,0, 0,1.21,-.14, .14,1.21,0,
]);

const patchSize = 16;
function seeds(cx, cz) {
  const random = randomStream(cx, cz);
  const grass = [], blooms = [];
  for (let i = 0; i < 1800; i++) {
    const x = cx + (random() - 0.5) * patchSize;
    const z = cz + (random() - 0.5) * patchSize;
    const y = height(x, z);
    if (y < 0.14 + 0.21 * random()) continue;
    const belt=latitude(x,z);
    if((belt<-.64||belt>.64&&climate(x,z)>.02)&&random()<.87)continue;
    grass.push(x, y - 0.03, z, random());
    if (meadow(x, z) > 0.65 && random() < 0.27)
      blooms.push(x, y - 0.03, z, random());
  }
  return [new Float32Array(grass), new Float32Array(blooms)];
}

const Patch = memo(function Patch({ x, z, materials }) {
  const roots = useMemo(() => seeds(x, z), [x, z]);
  // Three cannot infer a bounding sphere from our custom root attribute.
  const bounds = useMemo(() => new Sphere(new Vector3(x, 1, z), 14), [x, z]);
  return roots.map((points, i) => points.length > 0 && (
    <mesh key={i} material={materials[i]}>
      <instancedBufferGeometry boundingSphere={bounds} instanceCount={points.length / 4}>
        <bufferAttribute attach="attributes-position" args={[i ? flowers : blades, 3]} />
        <instancedBufferAttribute attach="attributes-root" args={[points, 4]} />
      </instancedBufferGeometry>
    </mesh>
  ));
});

function grid(center, step, radius, render) {
  const tiles = [];
  const cx = Math.round(center.x / step), cz = Math.round(center.z / step);
  for (let i = -radius; i <= radius; i++) {
    for (let j = -radius; j <= radius; j++) {
      tiles.push(render((cx + i) * step, (cz + j) * step));
    }
  }
  return tiles;
}

export default function Land({ world }) {
  const [center, setCenter] = useState({ x: 0, z: 0, low: false });
  const history = useMemo(() => ({
    positions: Array.from({ length: trailLength }, () => world.player.clone()),
    sampledAt: 0,
  }), [world]);
  const materials = useMemo(() => [{}, { FLOWERS: 1 }].map(defines => new ShaderMaterial({
    defines, side: DoubleSide, vertexShader, fragmentShader, fog: true,
    uniforms: {
      ...UniformsUtils.clone(UniformsLib.fog),
      trail: { value: history.positions }, age: { value: 0 },
      player: { value: world.player }, sun: { value: world.sun },
      time: { value: 0 }, wind: { value: 0 }, day: { value: 1 }, rain: { value: 0 },
    },
  })), [world, history]);
  useEffect(() => () => materials.forEach(material => material.dispose()), [materials]);
  useFrame(() => {
    const step = 0.15;
    if (world.time - history.sampledAt >= step) {
      history.positions.unshift(history.positions.pop().copy(world.player));
      history.sampledAt = world.time;
    }
    for (const { uniforms } of materials) {
      uniforms.age.value = (world.time - history.sampledAt) / step;
      uniforms.time.value = world.time;
      uniforms.wind.value = world.wind;
      uniforms.day.value = world.day;
      uniforms.rain.value = world.rain;
    }
    const x = Math.round(world.player.x / patchSize) * patchSize;
    const z = Math.round(world.player.z / patchSize) * patchSize;
    if (center.x !== x || center.z !== z ||center.low!==world.low) setCenter({ x, z,low:world.low });
  });
  return (
    <>
      {grid(center, tileSize, 4, (x, z) => <Hill key={x + ":" + z} x={x} z={z} far={Math.hypot(x-center.x,z-center.z)>(center.low?56:80)} />)}
      {grid(center, patchSize, 2, (x, z) => (
        <Patch key={x + ":" + z} x={x} z={z} materials={materials} />
      ))}
    </>
  );
}
