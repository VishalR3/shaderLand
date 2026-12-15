import { predator } from "./expedition.js";
import { Vector3 } from "three";
import { height } from "./terrain.js";
import { biome, separate } from "./habitat.js";

import { zones } from "./biomes.js";
// Relative frequencies in the order of zones.
export const species = [
  {
    name: "Rabbit",
    weights: [30, 15, 8, 26, 22, 20],
    size: 0.52,
    hp: 1,
    color: "#d1b79b",
  },
  {
    name: "Deer",
    weights: [28, 25, 10, 22, 7, 35],
    size: 1.42,
    hp: 2,
    color: "#bb6935",
  },
  {
    name: "Dog",
    weights: [16, 6, 9, 5, 15, 9],
    size: 0.85,
    hp: 1,
    color: "#be6630",
  },
  {
    name: "Wolf",
    weights: [6, 23, 3, 29, 11, 6],
    size: 1.08,
    hp: 2,
    color: "#626b78",
  },
  {
    name: "Bear",
    weights: [3, 20, 1, 16, 0, 10],
    size: 1.68,
    hp: 4,
    color: "#603829",
  },
  {
    name: "Elephant",
    weights: [1, 0, 21, 0, 5, 0],
    size: 3.1,
    hp: 6,
    color: "#84818a",
  },
  {
    name: "Boar",
    weights: [10, 11, 13, 2, 20, 20],
    size: 1,
    hp: 2,
    color: "#593f36",
  },
  {
    name: "Zebra",
    weights: [0, 0, 35, 0, 20, 0],
    size: 1.58,
    hp: 2,
    color: "#f0eddc",
  },
  { name: "Fish", size: 0.42, hp: 1, color: "#ff863b" },
];
const land = species.filter((s) => s.weights);
export function chooseSpecies(zone, roll) {
  const index = zones.indexOf(zone);
  let ticket = roll * land.reduce((sum, s) => sum + s.weights[index], 0);
  return land.find((s) => (ticket -= s.weights[index]) < 0);
}

export function spawn(world, slot, initial, random = Math.random) {
  const { player, animals, objects } = world;
  for (let i = 0; i < 36; i++) {
    const angle = random() * Math.PI * 2;
    const distance = (initial ? 8 : 23) + random() * 23;
    const near = initial && slot < 2 && i < 12;
    const x = near
      ? 2 + slot * 4 + random() * 1.8
      : player.x + Math.sin(angle) * distance;
    const z = near ? -6 - random() * 5 : player.z + Math.cos(angle) * distance;
    const y = height(x, z);
    const fish = slot >= 26;
    if (fish ? y > -0.55 : y < 0.36) continue;
    const kind = fish ? species.at(-1) : chooseSpecies(biome(x, z), random());
    const position = new Vector3(x, fish ? 0.04 : y, z);
    const radius = kind.size * 0.43;
    if (
      objects.some(
        (o) => Math.hypot(x - o.x, z - o.z) < radius + o.radius + 0.3,
      ) ||
      animals.some(
        (a) => a && a.position.distanceTo(position) < radius + a.radius + 1.3,
      )
    )
      continue;
    return {
      kind,
      position,
      radius,
      hp: kind.hp,
      angle,
      phase: random() * 6,
      moving: false,
      turn: world.time + (near ? 7 : 1) + random() * 4,
      scared: 0,
      flash: 0,
      fish,
      death: null,
    };
  }
  return null;
}

export function updateAnimals(world, dt) {
  const { animals, player, time, objects } = world;
  for (let i = 0; i < animals.length; i++) {
    const a = animals[i];
    if (
      !a ||
      a.position.distanceToSquared(player) > 54 ** 2 ||
      (a.death !== null && time - a.death > 8)
    ) {
      if (time >= world.retry[i]) {
        animals[i] = spawn(world, i, !world.started);
        world.retry[i] = time + 1;
      }
      continue;
    }
    if (!a.hp) continue;
    const p = a.position;
    const dx = p.x - player.x,
      dz = p.z - player.z;
    const chase = predator(world, a, dt);
    const shy = a.kind.name === "Rabbit" || a.kind.name === "Deer";
    if (chase === null && dx * dx + dz * dz < (shy ? 4.5 : 2.4) ** 2)
      a.scared = time + 1.6;
    const fleeing = a.scared > time;
    if (chase !== null) a.scared = 0;
    else if (fleeing) a.angle = Math.atan2(dx, dz);
    else if (time > a.turn) {
      a.angle += Math.random() * 4 - 2;
      a.moving = !a.moving;
      a.turn = time + 1 + Math.random() * 4;
    }
    const speed =
      chase ?? (fleeing ? 3.4 : a.fish ? 0.85 : a.moving ? 0.72 : 0);
    a.phase += dt * (speed * 3 + 0.35);
    const x = p.x,
      z = p.z;
    p.x += Math.sin(a.angle) * dt * speed;
    p.z += Math.cos(a.angle) * dt * speed;
    if (!a.fish) separate(p, a.radius * 0.72, objects);
    const ground = height(p.x, p.z);
    if (a.fish ? ground > -0.38 : ground < 0.14) {
      p.x = x;
      p.z = z;
      a.angle += 2.2;
    }
    p.y = a.fish ? 0.035 + 0.12 * Math.sin(a.phase) : height(p.x, p.z);
  }
  world.started = true;
}
