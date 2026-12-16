import { height } from "./terrain.js";
import { biome } from "./biomes.js";
import { randomStream } from "./random.js";
import { distance } from "./expedition.js";

export const charms = [
  ["feather", "Sky feather", "Higher jumps"],
  ["thunder", "Thunderheart", "Storms restore energy"],
  ["moon", "Moonstone", "Faster travel by night"],
  ["roots", "Living roots", "Standing still restores health"],
  ["echo", "Echo crystal", "A chance to repeat a spell"],
  ["water", "River spirit", "Faster travel near water"],
  ["bag", "Endless pouch", "A chance to double gathered supplies"],
  ["chrono", "Chronoshard", "Longer magic effects"],
  ["beast", "Whispering bell", "Strengthens animal bonds"],
  ["phoenix", "Phoenix feather", "Spend a stack to revive in place"],
];

export const buildings = [
  ["Cabin", 3, "Display your latest expedition photograph"],
  ["Garden", 2, "Grow food and herbs. Rain and blooms boost growth"],
  ["Tower", 4, "Survey nearby landmarks"],
  ["Workshop", 4, "Produce Stardust from wood with a resident artisan"],
  ["Market", 4, "Recruit a trader and link two camps for coin income"],
  ["Stable", 3, "Keep a spirit horse and replenish food for companions"],
  ["Sanctuary", 3, "Protect wildlife and strengthen your companion bond"],
  ["Bridge", 3, "A raised crossing towards nearby water"],
  ["Portal", 5, "Travel instantly to another portal"],
];
export const chapters = [
  "The first settlers built the arches over fault lines. Their surveyors used the stars to tune each gate.",
  "The tide engines still run. Each time the field reverses, drowned valleys breathe again.",
  "A laboratory log describes a garden suspended above the clouds. It is still drifting.",
  "The beasts are living archives. Each carries the memory of a landscape the settlers lost.",
  "The final engineer scattered the keys among the herds. No single village would command the sky again.",
];
export function frontier() {
  return {
    perks: Object.fromEntries(charms.map(([key]) => [key, 0])),
    towns: {},
    structures: [],
    charted: {},
    legends: new Set(),
    decoded: new Set(),
    pins: null,
    archive: [],
    photos: [],
    outfit: 0,
    bridges: [],
    districtRevision: 0,
  };
}
export function toast(w, message, seconds = 3) {
  w.message = message;
  w.until = w.time + seconds;
}
export function discover(w, site) {
  if (!w.charted[site.id]) w.charted[site.id] = { ...site };
  if (site.kind !== "Camp") return;
  w.towns[site.id] ??= {
    ...site,
    plots: [],
    workers: [],
    growth: 0,
    work: 0,
    trade: 0,
    stock: 0,
  };
}
export function grant(w, index) {
  const [id, name] = charms[index % charms.length];
  w.perks[id]++;
  toast(w, name + " · ×" + w.perks[id]);
}
export function spend(w, key, n) {
  if ((w.bag[key] || 0) + (w.vault[key] || 0) < n) return false;
  for (const from of [w.bag, w.vault]) {
    const used = Math.min(n, from[key] || 0);
    if (used) {
      from[key] -= used;
      if (!from[key]) delete from[key];
      n -= used;
    }
  }
  return true;
}
export function give(w, item, n = 1) {
  w.vault[item] = (w.vault[item] || 0) + n;
}
export function rebuild(w) {
  w.structures = [];
  w.bridges = [];
  for (const town of Object.values(w.towns)) {
    for (const plot of town.plots) {
      if (plot.kind === "Bridge") {
        for (const step of plot.steps) w.bridges.push(step);
      } else if (!["Garden", "Portal", "Sanctuary"].includes(plot.kind)) {
        w.structures.push({
          ...plot,
          radius: 1.45,
          h: plot.kind === "Tower" ? 7 : 3.8,
        });
      }
    }
  }
  w.districtRevision++;
  w.tile = null;
  w.patchId = null;
}
export const built = (town, kind) => town?.plots.some((p) => p.kind === kind);
export function build(w, town, kind) {
  const plan = buildings.find((a) => a[0] === kind);
  if (!plan || !town || built(town, kind)) return false;
  let plot;
  if (kind === "Bridge") {
    let best = -Infinity;
    for (let j = 0; j < 32; j++) {
      const yaw = (j * Math.PI) / 16,
        steps = [];
      let score = 0;
      for (let i = 0; i < 21; i++) {
        const x = town.x + Math.sin(yaw) * (4 + i * 1.35),
          z = town.z + Math.cos(yaw) * (4 + i * 1.35);
        const y = height(x, z);
        if (y < 0) score++;
        if (
          w.objects.some((o) => Math.hypot(x - o.x, z - o.z) < o.radius + 1.2)
        )
          score -= 3;
        steps.push({ x, y: Math.max(0.44, y + 0.12), z, radius: 1.32 });
      }
      if (score > best) {
        plot = { kind, yaw, steps };
        best = score;
      }
    }
  } else {
    for (let i = 0; i < 120; i++) {
      const angle = Math.PI / 2 + i * 2.4;
      const r = 7 + Math.floor(i / 16) * 2;
      const x = town.x + Math.sin(angle) * r,
        z = town.z + Math.cos(angle) * r,
        y = height(x, z);
      if (y < 0.3 || Math.hypot(x - w.player.x, z - w.player.z) < 2.5) continue;
      if (
        [...w.objects, ...w.bridges].some(
          (o) => Math.hypot(x - o.x, z - o.z) < o.radius + 2.25,
        )
      )
        continue;
      if (
        town.plots.some(
          (p) => p.kind !== "Bridge" && Math.hypot(p.x - x, p.z - z) < 5,
        )
      )
        continue;
      plot = { kind, x, y, z };
      break;
    }
  }
  if (!plot || !spend(w, "Wood", plan[1])) return false;
  town.plots.push(plot);
  if (kind === "Tower")
    for (const site of w.sites) w.charted[site.id] = { ...site };
  rebuild(w);
  return true;
}
export function recruit(w, town, job) {
  if (town.workers.includes(job) || !spend(w, "Food", 2)) return false;
  town.workers.push(job);
  return true;
}
export function portal(w, town) {
  const source = w.towns[w.camp?.id];
  if (
    !source ||
    distance(source, w.player) >= 7 ||
    !w.safe ||
    source === town ||
    !built(source, "Portal") ||
    !built(town, "Portal")
  )
    return false;
  w.player.set(town.x, height(town.x, town.z + 3), town.z + 3);
  w.tile = null;
  w.resetMotion = true;
  w.immunity = w.time + 4;
  w.shots.length = 0;
  toast(w, "Arrived · " + biome(town.x, town.z));
  return true;
}
export function updateTowns(w, dt) {
  const towns = Object.values(w.towns);
  const markets = towns.filter(
    (t) => built(t, "Market") && t.workers.includes("Trader"),
  );
  for (const t of towns) {
    if (built(t, "Garden"))
      t.growth = Math.min(
        60,
        t.growth +
          dt *
            (1 +
              w.rain * 2 +
              (w.event?.id === "bloom" ? 3 : 0) +
              (t.workers.includes("Grower") ? 1 : 0)),
      );
    if (built(t, "Stable") && (t.stock += dt) >= 100) {
      give(w, "Food");
      t.stock = 0;
    }
    if (built(t, "Workshop") && t.workers.includes("Artisan")) {
      t.work = Math.min(t.work + dt, 75);
      if (t.work >= 75 && w.vault.Wood) {
        w.vault.Wood--;
        if (!w.vault.Wood) delete w.vault.Wood;
        give(w, "Stardust");
        t.work = 0;
      }
    }
    if (built(t, "Sanctuary") && distance(t, w.player) < 20) {
      w.safe = true;
      const friend = w.friends[w.companion];
      if (friend) friend.bond = Math.min(100, friend.bond + dt * 0.4);
    }
  }
  if (markets.length > 1)
    for (const t of markets)
      if ((t.trade += dt) >= 50) {
        t.trade = 0;
        w.coins += 5;
      }
}
export function harvest(w, town) {
  if (town.growth < 60) return false;
  give(w, "Herb", 2);
  give(w, "Food", 3);
  town.growth = 0;
  return true;
}

// Two buried switches power each archive. A lingering echo or a quick dash can hold the circuit.
export function switches(site) {
  const rnd = randomStream(Math.floor(site.x), Math.floor(site.z));
  const angle = rnd() * Math.PI;
  return [-1, 1].map((sign) => {
    const x = site.x + Math.cos(angle) * 3.9 * sign,
      z = site.z + Math.sin(angle) * 3.9 * sign;
    return { x, z, y: height(x, z) };
  });
}
export function puzzle(w) {
  const s = w.nearest;
  if (
    s?.kind !== "Ruins" ||
    distance(w.player, s) > 14 ||
    w.decoded.has(s.id)
  ) {
    w.puzzle = null;
    return;
  }
  if (w.puzzle?.id !== s.id)
    w.puzzle = { id: s.id, pads: switches(s), until: [-1, -1] };
  const { pads, until } = w.puzzle;
  pads.forEach((pad, i) => {
    if (
      (distance(w.player, pad) < 1.3 && Math.abs(w.player.y - pad.y) < 1.5) ||
      (w.effects.echo &&
        w.echoPosition &&
        distance(w.echoPosition, pad) < 1.3 &&
        Math.abs(w.echoPosition.y - pad.y) < 1.5) ||
      w.event?.id === "aurora"
    )
      until[i] = w.time + 2.6;
  });
  if (until.every((t) => t > w.time)) {
    w.decoded.add(s.id);
    w.puzzle = null;
    give(w, "Stardust", 2);
    grant(w, w.decoded.size + 1);
    toast(w, "Archive opened · Explore below the arch", 5);
  }
}
export function updates(w, dt) {
  w.frozen =
    (biome(w.player.x, w.player.z) === "Frostwood" && w.day < 0.32) ||
    w.weather === "Snow";
  for (const step of w.bridges)
    if (distance(step, w.player) < 28) w.platforms.push(step);
  updateTowns(w, dt);
  if (w.speed < 0.15 && w.time - w.hitAt > 4)
    w.hp = Math.min(100, w.hp + w.perks.roots * dt * 1.75);
  if (w.storm > 0.4)
    w.stamina = Math.min(100, w.stamina + dt * w.perks.thunder * 7);
  if (w.nearest && distance(w.player, w.nearest) < 10) discover(w, w.nearest);
  if (w.pins && distance(w.player, w.pins) < 3) w.pins = null;
  puzzle(w);
}

// Clockwise bit masks for north, east, south and west.
export function rotate(tile) {
  return ((tile << 1) & 15) | (tile >> 3);
}
export function circuit(site) {
  const rand = randomStream(Math.floor(site.x), Math.floor(site.z));
  const path =
    rand() < 0.5 ? [0, 1, 2, 5, 4, 3, 6, 7, 8] : [0, 3, 6, 7, 4, 1, 2, 5, 8];
  const tiles = Array(9).fill(0);
  for (const [i, cell] of path.entries()) {
    for (const other of [path[i - 1] ?? -1, path[i + 1] ?? 9]) {
      tiles[cell] |= { 1: 2, 3: 4, "-1": 8, "-3": 1 }[other - cell];
    }
    for (let j = Math.floor(rand() * 4); j > 0; j--)
      tiles[cell] = rotate(tiles[cell]);
  }
  if (powered(tiles).size === 9) tiles[0] = rotate(tiles[0]);
  return tiles;
}
export function powered(tiles) {
  const live = new Set();
  if (tiles[0] & 8) live.add(0);
  for (const cell of live) {
    [-3, 1, 3, -1].forEach((offset, i) => {
      if ((i === 1 && cell % 3 === 2) || (i === 3 && cell % 3 === 0)) return;
      if (tiles[cell] & (1 << i) && tiles[cell + offset] & (1 << (i + 2) % 4))
        live.add(cell + offset);
    });
  }
  return live;
}
export function activate(w, site, tiles) {
  if (
    !w.decoded.has(site.id) ||
    w.archive.includes(site.id) ||
    powered(tiles).size !== 9 ||
    !(tiles[8] & 2)
  )
    return false;
  w.archive.push(site.id);
  w.score += 500;
  give(w, "Artifact");
  give(w, "Stardust", 3);
  grant(w, 4 + w.archive.length);
  return true;
}
