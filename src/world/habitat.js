import { height } from "./terrain.js";

import { landmark } from "./expedition.js";
import { randomStream } from "./random.js";
export { randomStream };

import { biome } from "./biomes.js";
export { biome, climate } from "./biomes.js";

export const tileSize = 32;
const cache = new Map();

// Rendering and movement use the same deterministic obstacle footprints.
export function obstacles(cx, cz) {
  const key = cx + ":" + cz;
  if (cache.has(key)) return cache.get(key);
  const random = randomStream(cx, cz);
  const objects = [];
  const sites = [];
  for (let i = Math.floor(cx / 64); i <= Math.ceil(cx / 64); i++)
    for (let j = Math.floor(cz / 64); j <= Math.ceil(cz / 64); j++) {
      const site = landmark(i, j);
      if (site) sites.push(site);
    }
  for (let i = 0; i < 16; i++) {
    const x = cx + ((i % 4) - 1.5) * 8 + (random() - 0.5) * 5;
    const z = cz + (Math.floor(i / 4) - 1.5) * 8 + (random() - 0.5) * 5;
    const y = height(x, z);
    const zone = biome(x, z);
    const chance = random();
    const rock = chance < (zone === "Badlands" ? 0.42 : 0.13);
    const density =
      zone === "Frostwood"
        ? 0.63
        : zone === "Autumn Grove"
          ? 0.72
          : zone === "Pinewood"
            ? 0.88
            : zone === "Savanna"
              ? 0.26
              : 0.45;
    if (chance > density || y < 0.32 || Math.hypot(x, z) < 8) continue;
    const radius = rock ? 0.45 + random() * 0.85 : 0.23;
    const h = rock ? radius * 1.1 : 3 + random() * 2.7;
    if (sites.some((s) => Math.hypot(s.x - x, s.z - z) < 5)) continue;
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
