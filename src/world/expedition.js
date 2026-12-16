import { record } from "./contracts.js";
import { height } from "./terrain.js";
import { randomStream } from "./random.js";

export const bindings = {
  forward: "KeyW",
  back: "KeyS",
  left: "KeyA",
  right: "KeyD",
  sprint: "ShiftLeft",
  orbitLeft: "KeyQ",
  orbitRight: "KeyE",
  reverse: "KeyX",
  look: "KeyL",
  jump: "Space",
  grapple: "KeyT",
  cycle: "KeyZ",
  befriend: "KeyC",
  atlas: "KeyN",
  spell1: "Digit1",
  spell2: "Digit2",
  spell3: "Digit3",
  bow: "KeyB",
  interact: "KeyF",
  pack: "KeyI",
  collect: "KeyG",
  ride: "KeyR",
  photo: "KeyP",
  hide: "KeyH",
  mute: "KeyM",
};
export const label = (code) =>
  code
    .replace(/^Key/, "")
    .replace(/^Digit/, "")
    .replace("ShiftLeft", "Shift");

export function expedition() {
  return {
    mode: "home",
    keys: { ...bindings },
    equipped: false,
    hp: 100,
    stamina: 100,
    exhausted: false,
    immunity: 5,
    hitAt: -10,
    safe: false,
    saved: null,
    sites: [],
    visited: new Set(),
    bank: 0,
    volume: 0.55,
    muted: false,
    fov: 52,
    hidePlayer: false,
    low: false,
    turn: 0,
  };
}

// Choose the driest, flattest of several candidates per 64-unit cell.
export function landmark(i, j) {
  const rand = randomStream(i, j);
  const kind =
    i === 0 && j === 0
      ? "Camp"
      : ["Camp", "Lookout", "Ruins"][(((i + 2 * j) % 3) + 3) % 3];
  let best = null,
    score = -Infinity;
  for (let k = 0; k < 24; k++) {
    const x = i * 64 + (rand() - 0.5) * 43,
      z = j * 64 + (rand() - 0.5) * 43;
    const y = height(x, z);
    if (y < 0.9) continue;
    const slope =
      Math.abs(height(x + 2, z) - height(x - 2, z)) +
      Math.abs(height(x, z + 2) - height(x, z - 2));
    if (-slope > score) {
      best = { id: i + ":" + j, kind, x, y, z };
      score = -slope;
    }
  }
  if (!i && !j) return { id: "0:0", kind, x: 10, y: height(10, -4), z: -4 };
  return best;
}

export function sitesNear(x, z) {
  const result = [];
  const i = Math.round(x / 64),
    j = Math.round(z / 64);
  for (let dx = -2; dx <= 2; dx++)
    for (let dz = -2; dz <= 2; dz++) {
      const site = landmark(i + dx, j + dz);
      if (site) result.push(site);
    }
  return result;
}

export function distance(p, s) {
  return Math.hypot(p.x - s.x, p.z - s.z);
}

export function locate(w) {
  w.nearest = null;
  w.camp = null;
  for (const site of w.sites) {
    if (!w.nearest || distance(w.player, site) < distance(w.player, w.nearest))
      w.nearest = site;
    if (
      site.kind === "Camp" &&
      (!w.camp || distance(w.player, site) < distance(w.player, w.camp))
    )
      w.camp = site;
  }
  w.safe =
    !!w.camp &&
    (distance(w.player, w.camp) < 7 ||
      (distance(w.player, w.camp) < 20 &&
        !!w.towns?.[w.camp.id]?.plots.some((p) => p.kind === "Sanctuary")));
}

export function interact(w) {
  const site = w.nearest;
  if (!site || distance(w.player, site) > 5) return;
  w.until = w.time + 2.5;
  if (site.kind === "Ruins") record(w, "explore", site.id);
  if (site.kind === "Camp") {
    w.hp = w.stamina = 100;
    w.saved = site;
    w.bank = w.score;
    w.exhausted = false;
    w.message = "Rested · Score secured · Respawn set";
  } else if (!w.visited.has(site.id)) {
    w.visited.add(site.id);
    w.score += 75;
    if (site.kind === "Lookout")
      for (const place of w.sites) w.charted[place.id] = { ...place };
    if (site.kind === "Ruins")
      w.drops.push({
        x: w.player.x,
        z: w.player.z,
        key: "Artifact",
        until: w.time + 180,
      });
    w.message = site.kind + " discovered · +75";
  } else w.message = "Already explored";
}

export function sprinting(w, requested, dt) {
  if (w.stamina >= 28) w.exhausted = false;
  const active = requested && !w.exhausted && w.stamina > 0;
  w.stamina = Math.min(
    100,
    Math.max(
      0,
      w.stamina +
        (active ? (w.gear.includes("Scout boots") ? -9.5 : -19) : 13) * dt,
    ),
  );
  if (!w.stamina) w.exhausted = true;
  return active;
}

export function respawn(w) {
  if (w.perks.phoenix > 0) {
    w.perks.phoenix--;
    w.hp = 100;
    w.immunity = w.time + 8;
    w.message = "Phoenix feather · Revived";
    w.until = w.time + 3;
    return;
  }
  const site = w.saved ?? landmark(0, 0);
  const x = site.x,
    z = site.z + 3;
  w.player.set(x, height(x, z), z);
  w.cancelAim?.();
  w.score = w.bank;
  w.bag = {};
  w.mounted = false;
  if (["night", "roam"].includes(w.mission?.id)) {
    w.mission.seen.clear();
    w.mission.tracking = false;
    w.mission.count = 0;
  }
  w.found.clear();
  w.hp = w.stamina = 100;
  w.exhausted = false;
  w.shots.length = 0;
  w.immunity = w.time + 6;
  w.until = w.time + 3;
  w.message = "Back at camp · Secured score restored";
  w.resetMotion = true;
}

// Wolves alert nearby pack members. Bears defend a smaller home range.
export function predator(w, a, dt) {
  const wolf = a.kind.name === "Wolf";
  if (!wolf && a.kind.name !== "Bear") return null;
  const p = a.position;
  const d = distance(p, w.player);
  const protectedArea =
    w.safe ||
    w.player.y < w.waterLevel - 0.45 ||
    w.player.y > p.y + 2.5 ||
    w.time < w.immunity;
  if (protectedArea || d > 23) {
    a.alert = 0;
    if (d < 8) a.scared = w.time + 1;
    return null;
  }
  if (d < (wolf ? 10 : 6) || a.scared > w.time) {
    a.alert = w.time + 3;
    if (wolf)
      for (const other of w.animals) {
        if (
          other?.hp &&
          other.kind.name === "Wolf" &&
          distance(p, other.position) < 14
        )
          other.alert = w.time + 3;
      }
  }
  if (!(a.alert > w.time)) return null;
  a.angle = Math.atan2(w.player.x - p.x, w.player.z - p.z);
  a.phase += dt * 5;
  if (d > 1 + a.radius) return wolf ? 4.45 : 3.7;
  if (w.time - w.hitAt >= 1.25) {
    w.hp = Math.max(
      0,
      w.hp -
        Math.round(
          (wolf ? 14 : 26) *
            (w.event?.id === "blood" ? 1.45 : 1) *
            (w.gear.includes("Trail coat") ? 0.7 : 1),
        ),
    );
    w.hitAt = w.time;
    w.message = a.kind.name + " attack";
    w.until = w.time + 1;
    w.sound?.danger(p);
    if (!w.hp) respawn(w);
  }
  return 0;
}
