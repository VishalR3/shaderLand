import { test } from "node:test";
import assert from "node:assert/strict";
import { Vector3 } from "three";
import { createWorld } from "../src/world/simulation.js";
import { height } from "../src/world/terrain.js";
import { nearby } from "../src/world/habitat.js";
import {
  landmark,
  sitesNear,
  distance,
  locate,
  interact,
  sprinting,
  predator,
} from "../src/world/expedition.js";

function animal(name, x) {
  return {
    kind: { name },
    hp: 3,
    position: new Vector3(x, 1, 0),
    phase: 0,
    radius: 0.5,
    scared: 0,
  };
}

test("landmarks are repeatable and have dry clearings", () => {
  const sites = sitesNear(0, 0);
  assert.deepEqual(sites, sitesNear(0, 0));
  assert.equal(new Set(sites.map((s) => s.kind)).size, 3);
  for (const site of sites) {
    assert.equal(site.y, height(site.x, site.z));
    assert.ok(site.y > 0);
    assert.ok(nearby(site.x, site.z).every((o) => distance(o, site) >= 5));
  }
});

test("discovery awards points once and camping secures them", () => {
  const w = createWorld();
  w.sites = sitesNear(0, 0);
  const ruin = w.sites.find((s) => s.kind === "Ruins");
  w.player.copy(ruin);
  locate(w);
  interact(w);
  interact(w);
  assert.equal(w.score, 75);
  w.player.copy(landmark(0, 0));
  locate(w);
  w.hp = w.stamina = 10;
  interact(w);
  assert.equal(w.bank, 75);
  assert.equal(w.hp, 100);
  assert.equal(w.stamina, 100);
  assert.ok(w.safe);
  const wolf = animal("Wolf", 0);
  wolf.position.copy(w.player);
  w.time = 10;
  predator(w, wolf, 0.1);
  assert.equal(w.hp, 100);
  w.player.set(0, 1, 0);
  locate(w);
  w.hp = 5;
  w.score += 50;
  predator(w, animal("Bear", 1), 0.1);
  assert.equal(w.score, 75);
  assert.equal(w.hp, 100);
  assert.ok(distance(w.player, w.saved) < 7);
  assert.ok(w.immunity > w.time);
});

test("wolves alert packmates, bears defend locally, damage has a cooldown", () => {
  const w = createWorld();
  w.time = 20;
  w.animals = [animal("Wolf", 6), animal("Wolf", 15), animal("Bear", 8)];
  assert.ok(predator(w, w.animals[0], 0.1) > 0);
  assert.ok(predator(w, w.animals[1], 0.1) > 0);
  assert.equal(predator(w, w.animals[2], 0.1), null);
  const attacker = animal("Wolf", 1);
  predator(w, attacker, 0.1);
  predator(w, attacker, 0.1);
  assert.equal(w.hp, 86);
  w.time += 2;
  predator(w, attacker, 0.1);
  assert.equal(w.hp, 72);
});

test("sprinting needs recovery after exhaustion", () => {
  const w = createWorld();
  for (let i = 0; i < 53; i++) sprinting(w, true, 0.1);
  assert.equal(w.stamina, 0);
  assert.equal(sprinting(w, true, 0.1), false);
  for (let i = 0; i < 23; i++) sprinting(w, false, 0.1);
  assert.ok(sprinting(w, true, 0.1));
});
