import { MathUtils, Vector3 } from "three";
import { randomStream } from "./random.js";
import { height } from "./terrain.js";

export const eventTypes = [
  {
    id: "blood",
    name: "Blood Moon",
    giant: "Dreamwalker",
    description:
      "Seek the red moon’s spectral herd and follow the glowing spores.",
  },
  {
    id: "meteor",
    name: "Meteor Shower",
    giant: "Cloud Whale",
    description: "Gather Stardust where the falling stars land.",
  },
  {
    id: "migration",
    name: "Great Migration",
    giant: "Stoneback",
    description: "Follow the herds and land on the tortoise’s moving garden.",
  },
  {
    id: "flood",
    name: "Rising Tide",
    giant: "Leviathan",
    description: "The flood brings a sea giant. Look for its wake.",
  },
  {
    id: "gravity",
    name: "Gravity Storm",
    giant: "Storm Phoenix",
    description: "Leap between drifting rocks and ride the phoenix’s updraft.",
  },
  {
    id: "aurora",
    name: "Aurora",
    giant: "Crystal Stag",
    description:
      "Follow the spirit stag along the luminous path to a hidden cache.",
  },
  {
    id: "island",
    name: "Floating Island",
    giant: "Cloud Whale",
    description:
      "Ascend to the sky garden and claim its treasure before it fades.",
  },
  {
    id: "bloom",
    name: "Bloom Festival",
    giant: "Elderwood",
    description: "Follow the butterflies and collect rare Moonpetals.",
  },
  {
    id: "rift",
    name: "Time Fracture",
    giant: "Dreamwalker",
    description: "Pass through the shifting rings to bend local time.",
  },
  {
    id: "awakening",
    name: "The Awakening",
    giant: "Elderwood",
    description: "Ride the tremors onto the walking forest’s back.",
  },
];

export function events() {
  return {
    event: null,
    waterLevel: 0,
    breeze: new Vector3(),
    platforms: [],
    giants: [],
    timeScale: 1,
    nextEvent: 90,
    eventCount: 0,
    snow: 0,
    mist: 0,
  };
}

const { sin, cos, max, min, hypot } = Math;
const surface = (w, x, z) => max(w.waterLevel, height(x, z));
const distance = (a, b) => hypot(a.x - b.x, a.z - b.z);
const radius = { Elderwood: 4.3, Stoneback: 4.8, "Cloud Whale": 3.2 };
function reward(w, p, key) {
  w.drops.push({
    x: p.x,
    z: p.z,
    ...(p.id === "island" ? { y: p.y } : {}),
    key,
    until: w.time + 130,
  });
}

export function startEvent(w, id) {
  const type = eventTypes.find((entry) => entry.id === id);
  if (!type) return false;
  const heading = w.heading ?? 0;
  const x = w.player.x - sin(heading) * 23;
  const z = w.player.z - cos(heading) * 23;
  const duration = id === "awakening" ? 110 : 80;
  const e = (w.event = {
    ...type,
    duration,
    remaining: duration,
    elapsed: 0,
    x,
    z,
    heading,
    points: [],
    serial: ++w.eventCount,
  });
  // A new event may reuse the same support IDs at another location.
  if (w.support?.id && w.platforms.some((p) => p.id === w.support.id))
    w.support = null;
  w.platforms.length = 0;
  w.timeScale = 1;
  const name = type.giant;
  w.giants = [
    {
      id: name,
      name,
      x,
      y: 0,
      z,
      yaw: 0,
      radius: radius[name] ?? 2.4,
      met: false,
    },
  ];
  const rand = randomStream(e.serial, 624);
  if (id === "meteor" || id === "bloom") {
    for (let i = 0; i < 24; i++) {
      const a = i === 0 ? heading : rand() * Math.PI * 2;
      const r = i === 0 ? 11 : 4 + rand() * 22;
      const px = x + r * sin(a),
        pz = z + r * cos(a);
      const point = {
        x: px,
        y: surface(w, px, pz),
        z: pz,
        impact: 2 + i * 3.2,
      };
      if (id === "bloom") {
        if (height(px, pz) < 0.1) continue;
        if (e.points.length < 6) reward(w, point, "Moonpetal");
      }
      e.points.push(point);
    }
    // A shoreline festival may start over deep water.
    if (id === "bloom" && !e.points.length) {
      e.points.push({ x, y: w.waterLevel, z });
      reward(w, e, "Moonpetal");
    }
  }
  if (id === "aurora") {
    for (let i = 0; i < 23; i++) {
      const side = sin(i * 0.4) * 3,
        forward = i * 1.8 - 14;
      const px = x - sin(heading) * forward + cos(heading) * side;
      const pz = z - cos(heading) * forward - sin(heading) * side;
      e.points.push({
        id: "spirit-" + i,
        x: px,
        y: surface(w, px, pz) + 0.2,
        z: pz,
        radius: 1.16,
      });
    }
  }
  w.until = w.time + 4;
  w.message = type.name + " · " + type.description;
  w.sound?.chime(528);
  placeGiant(w);
  return true;
}

function placeGiant(w) {
  const e = w.event,
    g = w.giants[0];
  const t = e.elapsed;
  const a = t * 0.084;
  g.x = e.x + sin(a) * 12;
  g.z = e.z + (1 - cos(a)) * 7;
  g.yaw = Math.atan2(cos(a) * 12, sin(a) * 7);
  let deck = 0;
  switch (g.name) {
    case "Cloud Whale":
      // Circle outside the island's radius, clear of the landing platform.
      g.x = e.x + sin(a - e.heading) * 18;
      g.z = e.z - cos(a - e.heading) * 18;
      g.yaw = Math.atan2(cos(a - e.heading), sin(a - e.heading));
      g.y = 10 + sin(t * 0.35);
      deck = 2.6;
      break;
    case "Storm Phoenix":
      g.y = 10 + 2 * sin(t * 0.42);
      break;
    case "Crystal Stag": {
      const index = Math.min(22, t * 0.65);
      const first = e.points[Math.floor(index)],
        last = e.points[Math.ceil(index)];
      g.x = MathUtils.lerp(first.x, last.x, index % 1);
      g.z = MathUtils.lerp(first.z, last.z, index % 1);
      g.y = surface(w, g.x, g.z) + 0.36;
      const next = e.points[Math.floor(index) + 1];
      g.yaw = next ? Math.atan2(next.x - first.x, next.z - first.z) : e.heading;
      if (index === 22 && !e.cache) {
        e.cache = true;
        reward(w, g, "Artifact");
        reward(w, g, "Stardust");
      }
      break;
    }
    case "Leviathan":
      g.y = surface(w, g.x, g.z) + 0.48 * sin(t);
      break;
    case "Dreamwalker":
      g.y = surface(w, g.x, g.z) + 4 + sin(t * 0.7);
      break;
    default:
      g.y = surface(w, g.x, g.z);
      deck = g.name === "Stoneback" ? 4.5 : 7;
  }
  if (deck)
    w.platforms.push({
      id: g.id,
      x: g.x,
      y: g.y + deck,
      z: g.z,
      radius: g.radius,
    });
  if (!g.met && distance(w.player, g) < g.radius + 5) {
    g.met = true;
    w.onLegend?.(g);
  }
}

function eventEffects(w, e) {
  const t = e.elapsed;
  if (e.id === "blood" || e.id === "aurora") {
    // Eclipse daylight without touching the player's clock or pause state.
    w.day = 0.04;
    w.sun.set(sin(e.heading), -0.18, cos(e.heading)).normalize();
  }
  if (e.id === "gravity") {
    for (let i = 0; i < 13; i++) {
      const angle = i * 2.4 + t * 0.06;
      const r = 6 + i * 1.2;
      w.platforms.push({
        id: "shard-" + i,
        x: e.x + sin(angle) * r,
        z: e.z + cos(angle) * r,
        y: 6 + (i % 6) * 1.75 + sin(i + t * 0.8),
        radius: 1.65,
      });
    }
  }
  if (e.id === "aurora") {
    for (const p of e.points) {
      p.y = surface(w, p.x, p.z) + 0.2;
      w.platforms.push(p);
    }
  }
  if (e.id === "meteor" || e.id === "bloom") {
    for (const p of e.points) p.y = surface(w, p.x, p.z);
  }
  if (e.id === "island") {
    const island = {
      id: "island",
      x: e.x,
      y: 12 + sin(t * 0.4),
      z: e.z,
      radius: 6,
    };
    w.platforms.push(island);
    if (
      !e.cache &&
      distance(w.player, island) < 3 &&
      Math.abs(w.player.y - island.y) < 1
    ) {
      e.cache = true;
      reward(w, island, "Artifact");
      reward(w, island, "Stardust");
      w.message = "Sky garden · Treasure revealed";
      w.until = w.time + 3;
    }
  }
  if (e.id === "meteor") {
    for (const p of e.points) {
      if (p.impact <= t && !p.landed) {
        p.landed = true;
        reward(w, p, "Stardust");
      }
    }
  }
  if (e.id === "rift") {
    const influence = 1 - MathUtils.smoothstep(distance(w.player, e), 5, 17);
    w.timeScale = 1 + influence * 0.68 * sin(t * 0.75);
  }
  placeGiant(w);
  if (e.id === "awakening") {
    const g = w.giants[0];
    const pulse = Math.floor((t * 7) / 15);
    const radius = (t * 7) % 15;
    // The visible debris front lifts grounded explorers once per wave.
    if (
      e.lifted !== pulse &&
      w.grounded &&
      !w.support &&
      Math.abs(distance(w.player, g) - radius) < 0.8
    ) {
      e.lifted = pulse;
      w.velocity.y = 14;
      w.grounded = false;
      w.jumps = 0;
      w.message = "Tremor · Jump again to reach the canopy";
      w.until = w.time + 1.7;
    }
    if (!e.cache && w.support?.id === g.id) {
      e.cache = true;
      w.vault.Artifact = (w.vault.Artifact || 0) + 1;
      w.message = "Canopy shrine · Artifact secured";
      w.until = w.time + 3;
    }
  }
}

export function updateEvents(w, dt) {
  w.platforms.length = 0;
  w.timeScale = 1;
  if (!w.event && w.time >= w.nextEvent) {
    // A stride coprime with ten gives a complete rotation without repeats.
    startEvent(w, eventTypes[(w.eventCount * 7 + 1) % eventTypes.length].id);
    w.platforms.length = 0;
  }
  const e = w.event;
  if (e) {
    e.remaining -= dt;
    e.elapsed += dt;
    if (e.remaining <= 0) {
      w.event = null;
      w.giants = [];
      w.nextEvent = w.time + 75;
    }
  }
  const flood = w.event?.id === "flood";
  const target = Math.max(
    w.rain * 0.32 + w.storm * 0.48,
    flood ? min(3.8, e.remaining * 0.45) : 0,
  );
  w.waterLevel += MathUtils.clamp(target - w.waterLevel, -0.5 * dt, 0.45 * dt);
  w.snow = MathUtils.damp(w.snow, w.weather === "Snow" ? 1 : 0, 1, dt);
  w.mist = MathUtils.damp(w.mist, w.weather === "Fog" ? 1 : 0, 1, dt);
  const direction = 0.23 + sin(w.time * 0.12) * 0.5;
  if (w.event?.id === "gravity") w.wind = 1;
  w.breeze.set(cos(direction) * w.wind, 0, sin(direction) * w.wind);
  if (w.event) eventEffects(w, e);
}
