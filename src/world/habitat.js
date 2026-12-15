import { height } from "./terrain.js";

export function randomStream(x, z) {
  let state = Math.imul(x, 73856093) ^ Math.imul(z, 19349663) ^ 9371;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function climate(x, z) {
  return Math.sin(x * 0.023 + 0.75 * Math.sin(z * 0.021));
}
export function biome(x, z) {
  const value = climate(x, z);
  return value > 0.54 ? "Savanna" : value < -0.54 ? "Pinewood" : "Meadow";
}

export const tileSize = 32;
const cache = new Map();

// Rendering and movement use the same deterministic obstacle footprints.
export function obstacles(cx, cz) {
  const key = cx + ":" + cz;
  if (cache.has(key)) return cache.get(key);
  const random = randomStream(cx, cz);
  const objects = [];
  for (let i = 0; i < 16; i++) {
    const x = cx + ((i % 4) - 1.5) * 8 + (random() - 0.5) * 5;
    const z = cz + (Math.floor(i / 4) - 1.5) * 8 + (random() - 0.5) * 5;
    const y = height(x, z);
    const zone = biome(x, z);
    const chance = random();
    const rock = chance < 0.13;
    const density =
      zone === "Pinewood" ? 0.88 : zone === "Savanna" ? 0.26 : 0.45;
    if (chance > density || y < 0.32 || Math.hypot(x, z) < 8) continue;
    const radius = rock ? 0.45 + random() * 0.85 : 0.23;
    const h = rock ? radius * 1.1 : 3 + random() * 2.7;
    objects.push({ x, y, z, zone, rock, radius, h });
  }
  if (cache.size >= 192) cache.delete(cache.keys().next().value);
  cache.set(key, objects);
  return objects;
}

export function nearby(x, z) {
  const list = [];
  const cx = Math.round(x / tileSize),
    cz = Math.round(z / tileSize);
  for (let i = -1; i <= 1; i++)
    for (let j = -1; j <= 1; j++)
      list.push(...obstacles((cx + i) * tileSize, (cz + j) * tileSize));
  return list;
}

export function separate(position, radius, objects) {
  for (const o of objects) {
    const dx = position.x - o.x,
      dz = position.z - o.z;
    const min = radius + o.radius;
    const distanceSq = dx * dx + dz * dz;
    if (distanceSq >= min * min) continue;
    const scale = min / Math.sqrt(distanceSq || 1);
    position.x = o.x + (distanceSq ? dx : 1) * scale;
    position.z = o.z + dz * scale;
  }
}
