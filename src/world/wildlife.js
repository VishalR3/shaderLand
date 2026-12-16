import { Vector3 } from "three";
import { predator, distance } from "./expedition.js";
import { height } from "./terrain.js";
import { biome, separate } from "./habitat.js";
import { zones } from "./biomes.js";
import { companionTypes, updateCompanion } from "./ecosystem.js";

// Relative frequencies in the order of zones. Spirits and golems have
// dedicated encounter conditions instead of a permanent habitat.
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
    name: "Bear",
    weights: [3, 20, 1, 16, 0, 10],
    size: 1.68,
    hp: 4,
    color: "#603829",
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
  ...companionTypes,
  { name: "Fish", size: 0.42, hp: 1, color: "#ff863b" },
];
const kinds = Object.fromEntries(species.map((s) => [s.name, s]));
const land = species.filter((s) => s.weights);
const herd = new Set(["Deer", "Elephant", "Zebra"]);
const hunters = new Set(["Wolf", "Bear", "Fox", "Owl"]);
const prey = new Set(["Rabbit", "Deer", "Zebra"]);

export function chooseSpecies(zone, roll) {
  const index = zones.indexOf(zone);
  let ticket = roll * land.reduce((sum, s) => sum + s.weights[index], 0);
  return land.find((s) => (ticket -= s.weights[index]) < 0);
}

// Local losses suppress new arrivals of that species for a while. Moving
// over the streaming boundary does not count as a death.
function region(name, p) {
  return name + ":" + Math.round(p.x / 64) + ":" + Math.round(p.z / 64);
}
function pressure(w, kind, p) {
  const until = w.pressure?.get(region(kind.name, p)) || 0;
  return Math.max(0, until - w.time);
}
export function spawn(w, slot, initial, random = Math.random) {
  const { player, animals, objects } = w;
  const event = w.event?.id;
  const fish = slot >= 26;
  const water = w.waterLevel ?? 0;
  const ruins =
    slot === 23 &&
    w.sites.find((s) => s.kind === "Ruins" && distance(s, player) < 40);
  const mystic = slot === 24 && (w.day < 0.32 || event === "aurora");
  if (slot === 23 && !ruins && event !== "awakening") return null;
  if (slot === 24 && !mystic) return null;
  const previous = animals[slot - 1];
  const grouped =
    slot % 3 !== 0 &&
    previous?.hp &&
    (herd.has(previous.kind.name) || previous.kind.name === "Wolf");
  for (let i = 0; i < 36; i++) {
    const angle = random() * Math.PI * 2;
    const near = initial && slot === 0 && !w.friends.dog && i === 0;
    const group = grouped && slot < 23 && i < 12;
    const origin = ruins || (group ? previous.position : player);
    const range = near
      ? 3.5
      : ruins || group
        ? 3 + random() * 3
        : mystic || slot === 23
          ? 9 + random() * 12
          : (initial ? 8 : 23) + random() * 23;
    const x = near ? player.x + 2.3 : origin.x + Math.sin(angle) * range;
    const z = near ? player.z - 2.8 : origin.z + Math.cos(angle) * range;
    const y = height(x, z);
    if (fish ? y > water - 0.55 : y < water + 0.36) continue;
    const zone = biome(x, z);
    let kind;
    if (fish) kind = kinds.Fish;
    else if (near) kind = kinds.Dog;
    else if (mystic) kind = kinds["Spirit cat"];
    else if (slot === 23) kind = kinds["Miniature golem"];
    else if (group) kind = previous.kind;
    else if (event === "migration" && random() < 0.7)
      kind = zone === "Savanna" ? kinds.Zebra : kinds.Deer;
    else kind = chooseSpecies(zone, random());
    const position = new Vector3(x, fish ? water + 0.04 : y, z);
    if (pressure(w, kind, position) > random() * 35) continue;
    const radius = kind.size * 0.43;
    if (
      objects.some((o) => distance(position, o) < radius + o.radius + 0.3) ||
      animals.some(
        (a) =>
          a?.hp && distance(position, a.position) < radius + a.radius + 1.3,
      )
    )
      continue;
    if (kind.id === "owl") position.y += 2.3;
    return {
      kind,
      position,
      home: position.clone(),
      radius,
      hp: kind.hp,
      angle,
      phase: random() * 6,
      moving: false,
      turn: w.time + (near ? 15 : 1) + random() * 4,
      scared: 0,
      flash: 0,
      fish,
      death: null,
      activity: "idle",
      searchAt: 0,
      fed: 0,
      lastX: x,
      lastZ: z,
    };
  }
  return null;
}

function face(a, target) {
  a.angle = Math.atan2(target.x - a.position.x, target.z - a.position.z);
}
function nearest(a, list, radius, accept) {
  let target = null;
  for (const other of list) {
    if (!other?.hp || other === a || !accept(other)) continue;
    const d = distance(a.position, other.position);
    if (d < radius) {
      radius = d;
      target = other;
    }
  }
  return target;
}
function hunts(a, b) {
  if (a.kind.id === "fox" || a.kind.id === "owl")
    return b.kind.name === "Rabbit";
  return prey.has(b.kind.name);
}

// Scan the shoreline and shelters periodically, never on every frame.
function refuge(w, a, storm) {
  if (a.searchAt > w.time && storm === a.shelter) return a.goal;
  a.searchAt = w.time + 3;
  a.shelter = storm;
  const p = a.position;
  let best = Infinity;
  a.goal = null;
  if (storm) {
    for (const o of w.objects) {
      const d = distance(o, p);
      if (!o.rock && o.y > (w.waterLevel ?? 0) + 0.3 && d < best) {
        best = d;
        a.goal = o;
      }
    }
    a.goal ??= a.home;
    return a.goal;
  }
  for (let i = 0; i < 12; i++) {
    const angle = (i * Math.PI) / 6;
    for (let r = 2; r < 20 && r < best; r += 2) {
      const x = p.x + r * Math.sin(angle),
        z = p.z + r * Math.cos(angle);
      if (height(x, z) < (w.waterLevel ?? 0) + 0.3) {
        best = r;
        a.goal = { x, z };
      }
    }
  }
  return a.goal;
}

function behavior(w, a, dt) {
  const p = a.position,
    name = a.kind.name;
  const d = distance(p, w.player),
    event = w.event?.id;
  const effects = w.effects || {};
  const water = w.waterLevel ?? 0;
  const hunter = hunters.has(name);
  const flock = herd.has(name) || name === "Wolf";
  const night = w.day < 0.3;
  function go(activity, speed, target, away = false) {
    a.activity = activity;
    if (target) face(a, target);
    if (away) a.angle += Math.PI;
    return speed;
  }
  if (!a.fish) {
    if (p.y < water + 0.14 && name !== "Owl") {
      // Follow the local slope out of rising water.
      a.angle = Math.atan2(
        height(p.x + 1, p.z) - height(p.x - 1, p.z),
        height(p.x, p.z + 1) - height(p.x, p.z - 1),
      );
      return go("escaping flood", 2.8);
    }
    a.alert = a.alert || 0;
    if (
      hunter &&
      effects.echo &&
      w.echoPosition &&
      distance(p, w.echoPosition) < 18
    ) {
      a.alert = 0;
      return go(
        "investigating echo",
        distance(p, w.echoPosition) > 1 ? 3 : 0,
        w.echoPosition,
      );
    }
    if (effects.call && d < 35) {
      a.alert = 0;
      a.scared = 0;
      return go("answering call", d > 3 + a.radius ? 3 : 0, w.player);
    }
    if (w.storm > 0.55) {
      a.alert = 0;
      const tree = refuge(w, a, true);
      return go(
        "sheltering",
        distance(p, tree) > 1.4 + a.radius ? 2.3 : 0,
        tree,
      );
    }
    if (name === "Wolf" || name === "Bear") {
      if (w.companion === "wolf" && d < 5 + w.friends.wolf.bond * 0.05) {
        a.alert = 0;
        return go("retreating", 3.5, w.player, true);
      }
      if (name === "Bear" && distance(p, a.home) > 11) {
        a.alert = 0;
        return go("defending territory", 2, a.home);
      }
      if (effects.shape) a.alert = 0;
      else {
        if (event === "blood" && d < 19) a.alert = w.time + 2;
        const chase = predator(w, a, dt);
        if (chase !== null) return go("pursuing", chase);
      }
    }
    if (name === "Dog" && w.time < a.turn && !a.wander && a.scared <= w.time)
      return go("waiting", 0, w.player);
    if (!effects.shape && d < (prey.has(name) ? 4.5 : 2))
      a.scared = w.time + 1.6;
    if (a.scared > w.time && !effects.shape)
      return go("fleeing", 3.4, w.player, true);
    if (prey.has(name)) {
      const threat = nearest(
        a,
        w.animals,
        6,
        (b) => hunters.has(b.kind.name) && hunts(b, a) && b.fed <= w.time,
      );
      if (threat) return go("evading", 3.25, threat.position, true);
    }
    if (!w.safe && hunter && a.fed <= w.time && (night || name !== "Owl")) {
      const victim = nearest(a, w.animals, night ? 15 : 9, (b) => hunts(a, b));
      if (victim) {
        if (distance(p, victim.position) < a.radius + victim.radius + 0.27) {
          victim.hp = 0;
          victim.death = w.time;
          a.fed = w.time + 45;
          return go("feeding", 0);
        }
        return go("hunting", night ? 4.05 : 3.45, victim.position);
      }
    }
    if (w.time < a.fed - 40) return go("feeding", 0);
    if (flock) {
      const neighbor = nearest(a, w.animals, 18, (b) => b.kind === a.kind);
      if (
        neighbor &&
        distance(p, neighbor.position) < a.radius + neighbor.radius + 0.45
      )
        return go("spacing", 1.1, neighbor.position, true);
      if (herd.has(name) && event === "migration") {
        a.angle = Math.PI * 0.5 + 0.22 * Math.sin(0.1 * w.time + p.z * 0.06);
        return go("migrating", 2.6);
      }
      if (neighbor && distance(p, neighbor.position) > 4 + a.radius)
        return go(
          name === "Wolf" ? "regrouping" : "herding",
          1.5,
          neighbor.position,
        );
    }
    if (
      (name === "Owl" && !night) ||
      (!hunter && night && name !== "Spirit cat")
    )
      return go("resting", 0);
    if (
      !hunter &&
      ((w.hour >= 5 && w.hour < 8) || (w.hour >= 17 && w.hour < 19))
    ) {
      const goal = refuge(w, a, false);
      if (goal)
        return go(
          p.y < water + 0.5 ? "drinking" : "seeking water",
          p.y < water + 0.5 ? 0 : 1.1,
          goal,
        );
    }
  }
  if (w.time > a.turn) {
    a.angle += Math.random() * 4 - 2;
    a.wander = !a.wander;
    a.turn = w.time + 1 + Math.random() * 4;
  }
  return go(
    a.wander ? "wandering" : "idle",
    a.fish ? 0.85 : a.wander ? 0.72 : 0,
  );
}

function walk(w, a, dt) {
  const p = a.position,
    x = p.x,
    z = p.z;
  const water = w.waterLevel ?? 0;
  const flight = a.kind.id === "owl";
  const speed = behavior(w, a, dt);
  a.moving = speed > 0;
  a.phase += dt * (speed * 3 + 0.35);
  p.x += Math.sin(a.angle) * dt * speed;
  p.z += Math.cos(a.angle) * dt * speed;
  if (!a.fish && !flight) separate(p, a.radius * 0.72, w.objects);
  const ground = height(p.x, p.z);
  if (
    a.fish
      ? ground > water - 0.38
      : ground < water + 0.14 && ground <= height(x, z)
  ) {
    p.x = x;
    p.z = z;
    a.angle += 2.2;
  }
  p.y = a.fish
    ? water + 0.035 + 0.12 * Math.sin(a.phase)
    : flight
      ? Math.max(height(p.x, p.z), water) + 2.3 + 0.24 * Math.sin(a.phase)
      : Math.max(height(p.x, p.z), water - a.kind.size * 0.4);
  if (
    !a.fish &&
    !flight &&
    p.y > water &&
    Math.hypot(p.x - a.lastX, p.z - a.lastZ) > 1.35
  ) {
    a.lastX = p.x;
    a.lastZ = p.z;
    if (w.tracks.length >= 128) w.tracks.shift();
    w.tracks.push({
      x: p.x,
      z: p.z,
      name: a.kind.name,
      angle: a.angle,
      until: w.time + 38,
    });
  }
}

export function updateAnimals(w, dt) {
  const { animals, player, time } = w;
  updateCompanion(w, dt);
  for (const [key, until] of w.pressure)
    if (until <= time) w.pressure.delete(key);
  while (w.tracks.length && w.tracks[0].until <= time) w.tracks.shift();
  const counts = {};
  for (let i = 0; i < animals.length; i++) {
    const a = animals[i];
    if (a && !a.hp && !a.counted) {
      a.counted = true;
      const lost = pressure(w, a.kind, a.position);
      w.pressure.set(
        region(a.kind.name, a.position),
        time + Math.min(120, lost + 32),
      );
      w.retry[i] = time + 12 + Math.min(lost, 35);
    }
    if (
      !a ||
      distance(a.position, player) > 54 ||
      (a.death !== null && time - a.death > 8) ||
      (a.fish &&
        height(a.position.x, a.position.z) >= (w.waterLevel ?? 0) - 0.2)
    ) {
      if (time >= w.retry[i]) {
        animals[i] = spawn(w, i, !w.started);
        w.retry[i] = time + 1;
      }
      continue;
    }
    if (!a.hp) continue;
    const slow = w.effects?.slow && distance(a.position, player) < 18;
    walk(w, a, slow ? dt * 0.22 : dt);
  }
  for (const a of animals)
    if (a?.hp) counts[a.kind.name] = (counts[a.kind.name] || 0) + 1;
  w.population = counts;
  w.started = true;
}
