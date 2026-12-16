import { Vector3 } from "three";
import { distance } from "./expedition.js";
import { separate } from "./habitat.js";
import { height } from "./terrain.js";
import { gather } from "./forage.js";

// Model data also describes wild members of these species. A bonded animal
// lives outside the wildlife pool so it never becomes a hunt target.
export const companionTypes = [
  {
    id: "dog",
    name: "Dog",
    description: "Fetches nearby drops. Look near the trailhead.",
    size: 0.85,
    hp: 1,
    color: "#be6630",
    weights: [16, 6, 9, 5, 15, 9],
  },
  {
    id: "wolf",
    name: "Wolf",
    description: "Drives nearby predators away. Common in cold forests.",
    size: 1.08,
    hp: 2,
    color: "#626b78",
    weights: [6, 23, 3, 29, 11, 6],
  },
  {
    id: "owl",
    name: "Owl",
    description: "Marks nearby wildlife. Look up in the woods.",
    size: 0.66,
    hp: 1,
    color: "#997051",
    weights: [4, 10, 2, 8, 2, 7],
  },
  {
    id: "fox",
    name: "Fox",
    description: "Forages for herbs. Watch the autumn groves.",
    size: 0.76,
    hp: 1,
    color: "#e66524",
    weights: [7, 10, 1, 8, 4, 16],
  },
  {
    id: "elephant",
    name: "Elephant",
    description: "Carries extra supplies. Travels in savanna herds.",
    size: 3.1,
    hp: 6,
    color: "#84818a",
    weights: [1, 0, 21, 0, 5, 0],
  },
  {
    id: "cat",
    name: "Spirit cat",
    description: "Restores health. Appears after dark and in auroras.",
    size: 0.72,
    hp: 2,
    color: "#58e4de",
  },
  {
    id: "golem",
    name: "Miniature golem",
    description: "Collects wood and Stardust. Search ruins or an awakening.",
    size: 0.94,
    hp: 4,
    color: "#7b8889",
  },
];

export function ecosystem() {
  return {
    friends: {},
    companion: null,
    ally: null,
    tracks: [],
    population: {},
    pressure: new Map(),
  };
}

function message(w, text) {
  w.message = text;
  w.until = w.time + 2.4;
}

function makeAlly(w, kind) {
  const position = new Vector3(w.player.x + 1.6, 0, w.player.z + 1);
  return {
    kind,
    position,
    hp: kind.hp,
    angle: 0,
    moving: false,
    phase: 0,
    fetchAt: 0,
  };
}

export function summon(w, id) {
  const kind = companionTypes.find((c) => c.id === id);
  if (id !== null && (!kind || !w.friends[id])) return false;
  w.companion = id;
  w.ally = kind ? makeAlly(w, kind) : null;
  if (w.ally) place(w, w.ally);
  message(w, kind ? kind.name + " joined you" : "Companion resting");
  return true;
}

export function befriendTarget(w) {
  const reach = 6 + (w.perks?.beast || 0) * 1.5;
  let candidate = null;
  let best = reach;
  for (const animal of w.animals) {
    if (!animal?.hp || !animal.kind.id || w.friends[animal.kind.id]) continue;
    const d = distance(animal.position, w.player);
    if (d <= best) {
      candidate = animal;
      best = d;
    }
  }
  return candidate;
}

export function befriend(w) {
  const candidate = befriendTarget(w);
  const reach = 6 + (w.perks?.beast || 0) * 1.5;
  if (!candidate) {
    message(w, "Approach a new companion within " + reach + " m");
    return false;
  }
  if (!(w.bag.Food > 0)) {
    message(w, "Bring 1 Food for the " + candidate.kind.name);
    return false;
  }
  if (--w.bag.Food === 0) delete w.bag.Food;
  const index = w.animals.indexOf(candidate);
  w.animals[index] = null;
  w.retry[index] = w.time + 15;
  const { id } = candidate.kind;
  w.friends[id] = { bond: Math.min(100, 10 + 10 * (w.perks?.beast || 0)) };
  summon(w, id);
  w.ally.position.copy(candidate.position);
  w.ally.angle = candidate.angle;
  message(w, "Befriended " + candidate.kind.name + " · −1 Food");
  w.sound?.chime(920);
  return true;
}

function place(w, ally) {
  const p = ally.position;
  const flying = ally.kind.id === "owl";
  if (!flying) separate(p, ally.kind.size * 0.27, w.objects);
  const ground = height(p.x, p.z);
  p.y = flying
    ? Math.max(w.waterLevel ?? 0, ground) + 2.45 + 0.22 * Math.sin(w.time * 3)
    : Math.max(ground, (w.waterLevel ?? 0) - ally.kind.size * 0.4);
}

function findSupply(w, range) {
  const id = w.companion;
  const nodes =
    id === "dog"
      ? w.drops
      : id === "golem"
        ? w.drops.concat(w.nodes || [])
        : w.nodes;
  if (!nodes || !["dog", "fox", "golem"].includes(id)) return null;
  let target = null;
  for (const node of nodes) {
    if (Math.abs((node.y ?? height(node.x, node.z)) - w.player.y) > 3) continue;
    if (w.harvested.has(node.id) || node.until <= w.time) continue;
    if (id === "fox" && node.key !== "Herb") continue;
    if (id === "golem" && node.key !== "Wood" && node.key !== "Stardust")
      continue;
    const d = distance(node, w.player);
    if (d < range) {
      target = node;
      range = d;
    }
  }
  return target;
}

export function updateCompanion(w, dt) {
  const id = w.companion,
    friend = w.friends[id];
  if (!friend) {
    w.ally = null;
    return;
  }
  if (w.ally?.kind.id !== id && !summon(w, id)) return;
  const ally = w.ally;
  const p = ally.position;
  const strength = friend.bond / 100;
  if (w.speed > 0.25) friend.bond = Math.min(100, friend.bond + dt * 0.5);
  if (id === "cat" && w.time - w.hitAt > 4)
    w.hp = Math.min(100, w.hp + dt * (0.6 + strength));

  const node = w.time >= ally.fetchAt && findSupply(w, 5 + strength * 6);
  const yaw = w.rideYaw || 0;
  const offset = id === "elephant" ? 3 : 1.45;
  const dx =
    (node
      ? node.x
      : w.player.x + offset * Math.cos(yaw) + 0.6 * Math.sin(yaw)) - p.x;
  const dz =
    (node
      ? node.z
      : w.player.z - offset * Math.sin(yaw) + 0.6 * Math.cos(yaw)) - p.z;
  const d = Math.hypot(dx, dz);
  const step = Math.min(d, (Math.max(4, w.speed + 2) + Math.min(4, d)) * dt);
  ally.moving = d > 0.19;
  if (ally.moving) {
    ally.angle = Math.atan2(dx, dz);
    p.x += (dx * step) / d;
    p.z += (dz * step) / d;
    ally.phase += step * 2.5;
  }
  if (distance(p, w.player) > 22) p.copy(w.player);
  place(w, ally);
  if (node && distance(p, node) < 0.95) {
    // Route collection through the same inventory checks and contracts as G.
    const previous = w.pickup;
    w.pickup = node;
    gather(w);
    w.pickup = previous === node ? null : previous;
    ally.fetchAt = w.time + 6 - strength * 3;
  }
}
