import { Vector3 } from "three";
import { biome } from "./biomes.js";
import { randomStream } from "./random.js";
import { blocked, center } from "./game.js";

export const jobs = {
  gather: {
    title: "Wild remedies",
    detail: "Gather five herbs from the field.",
    goal: 5,
    reward: 30,
    bonus: "Salve",
  },
  explore: {
    title: "Lost arches",
    detail: "Inspect three different ruins with the interact key.",
    goal: 3,
    reward: 65,
    bonus: "Artifact",
  },
  roam: {
    title: "Across the divide",
    detail: "Visit three different habitats in one life.",
    goal: 3,
    reward: 45,
    bonus: "Hide",
  },
  photo: {
    title: "First light",
    detail:
      "Save a photo of a live elephant within 32 m at 05:00–07:00. Try the savanna.",
    goal: 1,
    reward: 90,
    bonus: "Artifact",
  },
  watch: {
    title: "Eyes in the pines",
    detail:
      "Frame two living wolves together within 32 m for three seconds. Try Pinewood.",
    goal: 3,
    reward: 60,
    bonus: "Hide",
  },
  night: {
    title: "Night watch",
    detail:
      "Stay alive in Pinewood from 18:00 until 06:00. Enter before dusk and let the clock run.",
    goal: 12,
    reward: 100,
    bonus: "Salve",
  },
};
export function offers(w) {
  const list = Object.keys(jobs);
  const [i, j] = w.camp.id.split(":").map(Number);
  const random = randomStream(i, j);
  for (let k = list.length - 1; k > 0; k--) {
    const q = Math.floor(random() * (k + 1));
    [list[k], list[q]] = [list[q], list[k]];
  }
  const offset = (w.round * 3) % list.length;
  return list.slice(offset, offset + 3);
}
export function accept(w, id) {
  if (w.mission || !w.safe || !offers(w).includes(id)) return false;
  w.mission = { id, seen: new Set(), count: 0, previous: w.hour };
  return true;
}
export const ready = (w) =>
  !!w.mission && w.mission.count >= jobs[w.mission.id].goal;
export function claim(w) {
  if (!ready(w) || !w.safe) return false;
  const { id } = w.mission,
    job = jobs[id];
  w.coins += job.reward;
  w.vault[job.bonus] = (w.vault[job.bonus] || 0) + 1;
  if (!w.completed.includes(id)) w.completed.push(id);
  w.round++;
  w.mission = null;
  return true;
}
export function record(w, id, value) {
  const m = w.mission;
  if (m?.id !== id || ready(w)) return;
  if (id === "explore" || id === "roam") {
    m.seen.add(value);
    m.count = m.seen.size;
  } else m.count++;
}
const point = new Vector3(),
  projected = new Vector3(),
  check = new Vector3();
export function inFrame(w, camera, species) {
  let count = 0;
  for (const a of w.animals) {
    if (!a?.hp || a.kind.name !== species) continue;
    center(a, point);
    const dist = camera.position.distanceTo(point);
    projected.copy(point).project(camera);
    if (
      dist > 32 ||
      Math.abs(projected.x) > 0.96 ||
      Math.abs(projected.y) > 0.96 ||
      Math.abs(projected.z) > 1
    )
      continue;
    let visible = true;
    for (let d = 0.3; d < dist - 0.15; d += 0.23) {
      check.lerpVectors(camera.position, point, d / dist);
      if (blocked(check, w.objects)) {
        visible = false;
        break;
      }
    }
    if (visible) count++;
  }
  return count;
}
export function photoTaken(w, camera) {
  if (
    w.mission?.id === "photo" &&
    w.hour >= 5 &&
    w.hour < 7 &&
    inFrame(w, camera, "Elephant")
  )
    record(w, "photo");
}
export function updateMission(w, dt, camera) {
  const m = w.mission;
  if (!m || ready(w)) return;
  const zone = biome(w.player.x, w.player.z);
  if (m.id === "roam") record(w, "roam", zone);
  if (m.id === "watch") {
    camera.updateMatrixWorld();
    m.count = inFrame(w, camera, "Wolf") >= 2 ? Math.min(3, m.count + dt) : 0;
  }
  if (m.id === "night") {
    const elapsed = (w.hour - m.previous + 24) % 24;
    const jumped = elapsed > dt / 30 + 0.0001;
    if (zone !== "Pinewood" || jumped) {
      m.tracking = false;
      m.count = 0;
    } else if (w.running) {
      if (m.previous <= 18 && w.hour >= 18 && w.hour < 18.01) m.tracking = true;
      if (m.tracking) {
        m.count = (w.hour + 6) % 24;
        if (m.count >= 12) m.count = 12;
      }
    }
    m.previous = w.hour;
  }
}
export function missionText(w) {
  if (!w.mission) return "";
  const { count, id } = w.mission,
    job = jobs[id];
  return ready(w)
    ? job.title + " · Return to camp"
    : job.title +
        " · " +
        Math.floor(count) +
        "/" +
        job.goal +
        (id === "night" ? " h" : id === "watch" ? " s" : "");
}
