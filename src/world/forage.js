import { height } from "./terrain.js";
import { biome } from "./biomes.js";
import { randomStream } from "./random.js";
import { record } from "./contracts.js";
import { add } from "./supplies.js";

export function patch(cx, cz) {
  const rand = randomStream(cx, cz);
  const list = [];
  for (let i = 0; i < 11; i++) {
    const x = cx * 20 + (rand() - 0.5) * 19,
      z = cz * 20 + (rand() - 0.5) * 19;
    const rate = rand();
    if (height(x, z) < 0.3) continue;
    const key =
      rate < 0.05
        ? biome(x, z) + " gem"
        : rate < 0.45
          ? "Herb"
          : rate < 0.78
            ? "Wood"
            : "Food";
    list.push({ x, z, key, id: cx + ":" + cz + ":" + i });
  }
  if (!cx && !cz) list.push({ x: 1, z: -1.3, key: "Herb", id: "trailhead" });
  return list;
}
export function refresh(w) {
  const { x, z } = w.player;
  const i = Math.round(x / 20),
    j = Math.round(z / 20);
  if (w.patchId !== i + ":" + j) {
    w.patchId = i + ":" + j;
    w.nodes = [];
    for (let u = -1; u <= 1; u++)
      for (let v = -1; v <= 1; v++)
        w.nodes.push(
          ...patch(i + u, j + v).filter(
            (node) =>
              !w.objects.some(
                (o) => Math.hypot(o.x - node.x, o.z - node.z) < o.radius + 0.25,
              ),
          ),
        );
  }
  for (const [id, until] of w.harvested)
    if (until <= w.time) w.harvested.delete(id);
  w.drops = w.drops.filter((d) => d.until > w.time);
  w.pickup = null;
  let nearest = 2.55;
  for (const node of [...w.drops, ...w.nodes]) {
    if (
      w.harvested.has(node.id) ||
      Math.abs(
        w.player.y - (node.y ?? Math.max(w.waterLevel, height(node.x, node.z))),
      ) > 3
    )
      continue;
    const dist = Math.hypot(node.x - x, node.z - z);
    if (dist < nearest) {
      nearest = dist;
      w.pickup = node;
    }
  }
}
export function gather(w) {
  const node = w.pickup;
  if (!node) return;
  w.until = w.time + 1.6;
  if (!add(w, node.key)) {
    w.message = "Pack full · Store supplies at camp";
    return;
  }
  const extra =
    w.perks?.bag &&
    Math.random() < Math.min(0.8, 0.18 * w.perks.bag) &&
    add(w, node.key);
  if (node.id)
    w.harvested.set(
      node.id,
      w.time + (w.rain > 0.5 || w.event?.id === "bloom" ? 55 : 180),
    );
  else w.drops.splice(w.drops.indexOf(node), 1);
  if (node.key === "Herb") record(w, "gather");
  w.message = (extra ? "+2 " : "+1 ") + node.key;
  w.pickup = null;
  w.sound?.chime(620);
}
