import { test } from "node:test";
import assert from "node:assert/strict";
import { createWorld } from "../src/world/simulation.js";
import {
  activate,
  build,
  circuit,
  discover,
  harvest,
  portal,
  powered,
  puzzle,
  recruit,
  rotate,
  spend,
  updateTowns,
  updates,
} from "../src/world/frontier.js";
import { loadRun, saveRun } from "../src/world/save.js";
import { landmark, locate, sitesNear } from "../src/world/expedition.js";
import { saveCamp, loadCamp } from "../src/world/supplies.js";
function settlement() {
  const w = createWorld();
  w.sites = sitesNear(0, 0);
  w.player.set(10, 2, -1);
  locate(w);
  discover(w, w.camp);
  w.bag = { Wood: 80, Food: 10 };
  return [w, w.towns[w.camp.id]];
}
test("rain, resident growers and bloom accelerate a single harvest", () => {
  const [w, t] = settlement();
  assert.ok(build(w, t, "Garden"));
  assert.ok(!build(w, t, "Garden"));
  assert.ok(recruit(w, t, "Grower"));
  w.rain = 1;
  w.event = { id: "bloom" };
  updateTowns(w, 9);
  assert.ok(harvest(w, t));
  assert.ok(!harvest(w, t));
  assert.equal(w.vault.Food, 3);
  assert.equal(spend(w, "Food", 12), false);
  assert.equal(w.bag.Food, 8);
  assert.ok(spend(w, "Food", 10));
  assert.equal(w.vault.Food, 1);
});
test("a pair of staffed markets and portals link two settlements", () => {
  const [w, t] = settlement();
  const other = w.sites.find((s) => s.kind === "Camp" && s.id !== t.id);
  discover(w, other);
  const target = w.towns[other.id];
  for (const town of [t, target]) {
    assert.ok(build(w, town, "Market"));
    assert.ok(recruit(w, town, "Trader"));
    assert.ok(build(w, town, "Portal"));
  }
  updateTowns(w, 50);
  assert.equal(w.coins, 10);
  assert.ok(portal(w, target));
  assert.equal(w.player.x, target.x);
});
test("a bridge creates walking surfaces and the sanctuary protects beyond camp", () => {
  const [w, t] = settlement();
  assert.ok(build(w, t, "Bridge"));
  assert.ok(build(w, t, "Sanctuary"));
  w.player.x += 11;
  updates(w, 0.1);
  locate(w);
  assert.ok(w.safe);
  assert.ok(w.platforms.length);
});
test("echo holds the second switch and engines pay only once", () => {
  const w = createWorld();
  const s = (w.nearest = sitesNear(0, 0).find((s) => s.kind === "Ruins"));
  w.player.set(s.x, s.y, s.z);
  puzzle(w);
  const [a, b] = w.puzzle.pads;
  w.player.copy(a);
  w.echoPosition.copy(b);
  w.effects.echo = true;
  puzzle(w);
  assert.ok(w.decoded.has(s.id));
  const tiles = circuit(s);
  assert.ok(powered(tiles).size < 9);
  assert.equal(rotate(9), 3);
  const solved = [10, 10, 12, 6, 10, 9, 3, 10, 10];
  assert.ok(activate(w, s, solved));
  assert.ok(!activate(w, s, solved));
  assert.equal(w.vault.Stardust, 5);
});
test("old chest and new expedition restore together including town, companion and mission", () => {
  const [w, t] = settlement();
  const store = new Map();
  const storage = {
    getItem: (k) => store.get(k),
    setItem: (k, v) => store.set(k, v),
  };
  w.begun = true;
  w.mission = { id: "roam", seen: new Set(["Meadow"]) };
  w.friends.dog = { bond: 42 };
  w.companion = "dog";
  w.vault.Stardust = 3;
  build(w, t, "Cabin");
  saveRun(w, storage);
  saveCamp(w, storage);
  const copy = createWorld();
  loadCamp(copy, storage);
  assert.ok(loadRun(copy, storage));
  assert.equal(copy.structures[0].kind, "Cabin");
  assert.equal(copy.ally.kind.id, "dog");
  assert.ok(copy.mission.seen.has("Meadow"));
  assert.equal(copy.vault.Stardust, 3);
  assert.equal(copy.player.x, landmark(0, 0).x);
});

test("a corrupt settlement leaves the initial world intact", () => {
  const w = createWorld();
  const storage = {
    getItem: () =>
      JSON.stringify({
        position: [10, 0, 2],
        towns: { oops: {} },
        score: 400,
        harvested: [],
      }),
  };
  assert.equal(loadRun(w, storage), false);
  assert.deepEqual(w.towns, {});
  assert.equal(w.score, 0);
  assert.equal(w.player.x, 0);
});
