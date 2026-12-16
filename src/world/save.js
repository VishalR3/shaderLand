import { rebuild } from "./frontier.js";
import { height } from "./terrain.js";
import { summon } from "./ecosystem.js";
import { abilities } from "./traversal.js";

// The earlier camp save is still the source of truth for the shared chest.
const key = "wildlands.expedition.v2";
const fields = [
  "towns",
  "charted",
  "perks",
  "friends",
  "archive",
  "photos",
  "outfit",
  "mount",
  "bag",
  "bank",
  "saved",
  "score",
  "hp",
  "stamina",
  "hour",
  "weather",
  "time",
  "running",
  "keys",
  "pins",
  "volume",
  "muted",
  "slots",
  "nextEvent",
  "eventCount",
  "equipped",
  "mounted",
  "drops",
];
const sets = ["visited", "found", "legends", "decoded"];
export function saveRun(w, storage) {
  if (!w.begun) return;
  try {
    const data = {
      position: w.player.toArray(),
      companion: w.companion,
      harvested: [...w.harvested],
      mission: w.mission && { ...w.mission, seen: [...w.mission.seen] },
    };
    for (const field of fields) data[field] = w[field];
    for (const field of sets) data[field] = [...w[field]];
    (storage ?? localStorage).setItem(key, JSON.stringify(data));
    w.runError = false;
  } catch {
    w.runError = true;
  }
}
export function loadRun(world, storage) {
  // Stage restoration so an unreadable settlement cannot partially replace a live run.
  const w = { ...world, player: world.player.clone() };
  try {
    const data = JSON.parse((storage ?? localStorage).getItem(key));
    if (
      !data ||
      !Array.isArray(data.position) ||
      data.position.length !== 3 ||
      !data.position.every(Number.isFinite)
    )
      return false;
    if (
      !Array.isArray(data.slots) ||
      new Set(data.slots).size !== 3 ||
      data.slots.length !== 3 ||
      !data.slots.every((id) => abilities.some((a) => a.id === id))
    )
      delete data.slots;
    for (const field of fields)
      if (data[field] !== undefined) w[field] = data[field];
    for (const field of sets) w[field] = new Set(data[field]);
    w.keys = { ...w.defaultKeys, ...w.keys };
    w.harvested = new Map(data.harvested);
    w.mission = data.mission && {
      ...data.mission,
      seen: new Set(data.mission.seen),
    };
    const [x, , z] = data.position;
    w.player.set(x, Math.max(0, height(x, z)), z);
    w.immunity = w.time + 6;
    w.nextEvent = Math.max(w.time + 20, w.nextEvent);
    w.photos = w.photos
      .filter(
        (p) => typeof p === "string" && p.startsWith("data:image/jpeg;base64,"),
      )
      .slice(-6);
    rebuild(w);
    if (data.companion) summon(w, data.companion);
    w.resuming = true;
    world.player.copy(w.player);
    w.player = world.player;
    Object.assign(world, w);
    return true;
  } catch {
    world.runError = true;
    return false;
  }
}
