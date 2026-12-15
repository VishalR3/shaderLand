import test from "node:test";
import assert from "node:assert/strict";
import { PerspectiveCamera, Vector3 } from "three";
import { advance, createWorld } from "../src/world/simulation.js";
import { landmark, interact, respawn } from "../src/world/expedition.js";
import {
  accept,
  claim,
  jobs,
  offers,
  photoTaken,
  ready,
  updateMission,
} from "../src/world/contracts.js";
import {
  add,
  slots,
  capacity,
  recipes,
  relics,
  craft,
  deposit,
  withdraw,
  consume,
  sell,
  saveCamp,
  loadCamp,
} from "../src/world/supplies.js";
import { gather, refresh } from "../src/world/forage.js";
import { biome, zones } from "../src/world/biomes.js";
import { chooseSpecies } from "../src/world/wildlife.js";

function mission(id) {
  const w = createWorld();
  w.safe = true;
  w.camp = landmark(0, 0);
  if (!offers(w).includes(id)) w.round++;
  assert.ok(accept(w, id));
  w.safe = false;
  return w;
}
test("habitats have distinct pools with valid choices throughout the distribution", () => {
  const reached = new Set();
  for (let x = -150; x <= 150; x += 10)
    for (let z = -150; z <= 150; z += 10) reached.add(biome(x, z));
  assert.deepEqual(reached, new Set(zones));
  for (const zone of zones)
    for (let i = 0; i < 100; i++) assert.ok(chooseSpecies(zone, i / 100));
});
test("a full pack stops gathering and a harvest cannot be duplicated", () => {
  const w = mission("gather");
  assert.ok(add(w, "Food", 60));
  assert.equal(slots(w.bag), 12);
  refresh(w);
  assert.ok(w.pickup);
  const node = w.pickup;
  gather(w);
  assert.equal(w.pickup, node);
  deposit(w, "Food");
  gather(w);
  refresh(w);
  assert.notEqual(w.pickup, node);
  for (let i = 0; i < 5; i++) {
    w.pickup = { key: "Herb", id: "test" + i };
    gather(w);
  }
  assert.ok(ready(w));
});
test("chest, equipment, coins and collections survive death and browser reload", () => {
  const w = createWorld();
  const store = {
    setItem(k, v) {
      this[k] = v;
    },
    getItem(k) {
      return this[k];
    },
  };
  add(w, "Artifact");
  deposit(w, "Artifact");
  sell(w, "Artifact");
  assert.equal(w.coins, 30);
  for (const key of relics) {
    add(w, key);
    deposit(w, key);
  }
  assert.equal(w.coins, 180);
  withdraw(w, relics[0]);
  deposit(w, relics[0]);
  assert.equal(w.coins, 180);
  add(w, "Wood", 2);
  deposit(w, "Wood");
  add(w, "Hide", 3);
  assert.ok(
    craft(
      w,
      recipes.find((r) => r.name === "Saddlebags"),
    ),
  );
  assert.equal(capacity(w), 18);
  add(w, "Herb", 2);
  assert.ok(craft(w, recipes[0]));
  assert.ok(withdraw(w, "Salve"));
  w.hp = 20;
  consume(w, "Salve");
  assert.equal(w.hp, 75);
  add(w, "Food", 4);
  deposit(w, "Food");
  withdraw(w, "Food");
  w.mounted = true;
  saveCamp(w, store);
  respawn(w);
  assert.deepEqual(w.bag, {});
  assert.equal(w.vault.Food, 3);
  assert.equal(w.mounted, false);
  const reloaded = createWorld();
  loadCamp(reloaded, store);
  for (const key of ["vault", "gear", "collection", "coins"])
    assert.deepEqual(reloaded[key], w[key]);
});
test("board offers three distinct jobs, one active contract, single camp payout", () => {
  const w = mission("explore");
  const board = offers(w);
  assert.equal(new Set(board).size, 3);
  w.safe = true;
  assert.equal(accept(w, board[0]), false);
  w.safe = false;
  for (const id of ["A", "A", "B", "C"]) {
    w.nearest = { kind: "Ruins", id, x: 0, z: 1 };
    interact(w);
  }
  assert.equal(w.drops.length, 3);
  assert.ok(ready(w));
  assert.equal(claim(w), false);
  w.safe = true;
  assert.ok(claim(w));
  assert.equal(claim(w), false);
  assert.equal(w.coins, jobs.explore.reward);
  assert.equal(w.vault.Artifact, 1);
  assert.equal(new Set([...board, ...offers(w)]).size, 6);
});
test("expedition counts distinct zones and resets after defeat", () => {
  const w = mission("roam");
  for (const x of [0, 0, 45]) {
    w.player.x = x;
    updateMission(w, 0.05);
  }
  assert.equal(w.mission.count, 2);
  respawn(w);
  assert.equal(w.mission.count, 0);
  for (const x of [0, 45, -45]) {
    w.player.set(x, 1, 0);
    updateMission(w, 0.05);
  }
  assert.ok(ready(w));
});
test("night watch requires unbroken time in pinewood including midnight", () => {
  const w = mission("night");
  w.player.x = -45;
  function tick(n) {
    for (let i = 0; i < n; i++) {
      advance(w, 0.1);
      updateMission(w, 0.1);
    }
  }
  tick(400);
  assert.ok(w.mission.count > 0);
  w.hour = 5.99;
  tick(10);
  assert.equal(w.mission.count, 0);
  w.hour = 17.95;
  tick(100);
  w.player.x = 0;
  tick(1);
  assert.equal(w.mission.count, 0);
  w.player.x = -45;
  w.hour = 17.9;
  tick(3640);
  assert.ok(ready(w));
});
function scene(id) {
  const w = mission(id);
  const camera = new PerspectiveCamera(58, 1.5, 0.05, 450);
  camera.position.set(0, 8, 0);
  camera.updateMatrixWorld();
  const animal = (x, name) => ({
    position: new Vector3(x, 7, -10),
    hp: 2,
    kind: { name, size: 1.4 },
  });
  w.animals = [animal(-2, "Wolf"), animal(2, "Wolf"), animal(0, "Elephant")];
  return { w, camera };
}
test("sunrise photograph excludes blocked, dead and offscreen elephants", () => {
  const { w, camera } = scene("photo");
  photoTaken(w, camera);
  assert.ok(!ready(w));
  w.hour = 6;
  w.objects = [{ x: 0, z: -5, y: 6, radius: 0.5, h: 4 }];
  photoTaken(w, camera);
  assert.ok(!ready(w));
  w.objects = [];
  w.animals[2].hp = 0;
  photoTaken(w, camera);
  assert.ok(!ready(w));
  w.animals[2].hp = 1;
  w.animals[2].position.z = 10;
  photoTaken(w, camera);
  assert.ok(!ready(w));
  w.animals[2].position.z = -10;
  photoTaken(w, camera);
  assert.ok(ready(w));
});
test("wolf watch requires three continuous seconds with two wolves", () => {
  const { w, camera } = scene("watch");
  for (let i = 0; i < 20; i++) updateMission(w, 0.1, camera);
  w.animals[0].hp = 0;
  updateMission(w, 0.1, camera);
  assert.equal(w.mission.count, 0);
  w.animals[0].hp = 2;
  for (let i = 0; i < 31; i++) updateMission(w, 0.1, camera);
  assert.ok(ready(w));
});
