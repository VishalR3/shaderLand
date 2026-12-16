import assert from "node:assert/strict";
import test from "node:test";
import { Vector3 } from "three";
import { createWorld } from "../src/world/simulation.js";
import {
  befriend,
  befriendTarget,
  companionTypes,
  summon,
  updateCompanion,
} from "../src/world/ecosystem.js";
import { spawn, species, updateAnimals } from "../src/world/wildlife.js";
import { randomStream } from "../src/world/random.js";
import { height } from "../src/world/terrain.js";

function fixture(...members) {
  const w = createWorld();
  w.hour = 12;
  w.time = 10;
  w.started = true;
  w.player.set(0, height(0, 0), 0);
  w.animals = members.map(([name, x, z = 0]) => {
    const kind = species.find((k) => k.name === name);
    const position = new Vector3(x, height(x, z), z);
    return {
      kind,
      position,
      home: position.clone(),
      radius: 0.43 * kind.size,
      hp: kind.hp,
      angle: 0,
      phase: 0,
      death: null,
      turn: 100,
      fed: 0,
      lastX: x,
      lastZ: z,
    };
  });
  return w;
}

function tick(w, n = 1) {
  for (let i = 0; i < n; i++) {
    w.time += 0.05;
    updateAnimals(w, 0.05);
  }
}

test("starter dog waits, bonding spends one Food, recall keeps progress", () => {
  const w = createWorld();
  w.animals = [spawn(w, 0, true, randomStream(3, 0))];
  tick(w, 40);
  assert.equal(befriendTarget(w).kind.id, "dog");
  w.bag = {};
  assert.equal(befriend(w), false);
  w.bag.Food = 1;
  assert.equal(befriend(w), true);
  assert.deepEqual(w.bag, {});
  assert.equal(w.companion, "dog");
  assert.equal(w.animals[0], null);
  w.speed = 3;
  w.player.x = 12;
  tick(w, 40);
  assert.ok(w.ally.position.distanceTo(w.player) < 5);
  const bond = w.friends.dog.bond;
  assert.ok(bond > 10);
  assert.equal(summon(w, "fox"), false);
  assert.equal(summon(w, null), true);
  assert.equal(w.ally, null);
  assert.equal(summon(w, "dog"), true);
  assert.equal(w.friends.dog.bond, bond);
});

test("all seven companions are tameable and the bell extends reach", () => {
  assert.equal(companionTypes.length, 7);
  for (const kind of companionTypes) {
    const w = fixture([kind.name, 7]);
    w.bag.Food = 1;
    assert.equal(befriend(w), false);
    w.perks.beast = 1;
    assert.equal(befriend(w), true);
    assert.equal(w.ally.kind, kind);
    assert.equal(w.friends[kind.id].bond, 20);
  }
});

test("retrievers collect real resources and cat heals after danger", () => {
  for (const [id, key] of [
    ["dog", "Food"],
    ["fox", "Herb"],
    ["golem", "Stardust"],
  ]) {
    const w = fixture();
    w.bag = {};
    w.friends[id] = { bond: 50 };
    summon(w, id);
    const node = { x: 2, z: 1, key };
    if (id === "fox") w.nodes = [{ ...node, id: "herb" }];
    else w.drops = [{ ...node, until: 15 }];
    updateCompanion(w, 0.1);
    assert.equal(w.bag[key], 1);
    assert.ok(id === "fox" ? w.harvested.has("herb") : w.drops.length === 0);
  }
  const w = fixture();
  w.hp = 45;
  w.friends.cat = { bond: 20 };
  summon(w, "cat");
  tick(w, 2);
  assert.ok(w.hp > 45);
});

test("herds, evening water, night rest, migration and storm shelter", () => {
  const w = fixture(["Deer", 7], ["Deer", 16]);
  const [deer] = w.animals;
  tick(w);
  assert.equal(deer.activity, "herding");
  w.animals.length = 1;
  w.day = 0;
  tick(w);
  assert.equal(deer.activity, "resting");
  w.day = 1;
  w.hour = 17;
  tick(w);
  assert.equal(deer.activity, "seeking water");
  w.event = { id: "migration" };
  tick(w, 20);
  assert.equal(deer.activity, "migrating");
  assert.ok(w.tracks.length > 0);
  w.storm = 1;
  tick(w, 2);
  assert.equal(deer.activity, "sheltering");
  w.animals = [];
  w.time += 40;
  tick(w);
  assert.deepEqual(w.tracks, []);
});

test("wild predation depresses the local population and never rewards the player", () => {
  const w = fixture(["Wolf", 13], ["Rabbit", 13.4]);
  tick(w);
  assert.equal(w.animals[0].activity, "feeding");
  assert.equal(w.animals[1].hp, 0);
  assert.equal(w.pressure.size, 1);
  assert.deepEqual(w.population, { Wolf: 1 });
  assert.equal(w.score, 0);
  w.animals = [];
  w.time += 50;
  tick(w);
  assert.equal(w.pressure.size, 0);
});

test("guard, echo, call and time bubble change predator movement", () => {
  const w = fixture(["Wolf", 6], ["Wolf", 13]);
  const [wolf, pack] = w.animals;
  tick(w);
  assert.equal(pack.activity, "pursuing");
  w.effects.echo = true;
  w.echoPosition.set(10, 0, 0);
  tick(w);
  assert.equal(wolf.activity, "investigating echo");
  w.effects.echo = false;
  w.effects.call = true;
  w.effects.slow = true;
  const before = wolf.position.x;
  tick(w);
  assert.equal(wolf.activity, "answering call");
  assert.ok(Math.abs(before - wolf.position.x - 0.033) < 1e-6);
  w.effects.call = false;
  w.friends.wolf = { bond: 85 };
  summon(w, "wolf");
  tick(w);
  assert.equal(wolf.activity, "retreating");
});

test("bears return to their range and rising water sends land animals uphill", () => {
  const w = fixture(["Bear", 14]);
  const [bear] = w.animals;
  bear.home.set(0, 2, 0);
  tick(w);
  assert.equal(bear.activity, "defending territory");
  const before = bear.position.y;
  w.waterLevel = before + 0.2;
  tick(w);
  assert.equal(bear.activity, "escaping flood");
  assert.ok(bear.position.y > before);
});

test("special wildlife encounters follow time, ruins and world events", () => {
  const w = fixture();
  const random = randomStream(27, 19);
  assert.equal(spawn(w, 24, false, random), null);
  w.day = 0;
  assert.equal(spawn(w, 24, false, random).kind.id, "cat");
  w.day = 1;
  w.event = { id: "aurora" };
  assert.equal(spawn(w, 24, false, random).kind.id, "cat");
  assert.equal(spawn(w, 23, false, random), null);
  w.event = { id: "awakening" };
  assert.equal(spawn(w, 23, false, random).kind.id, "golem");
  w.event = null;
  w.sites = [{ kind: "Ruins", x: 10, z: 2 }];
  assert.equal(spawn(w, 23, false, random).kind.id, "golem");
});

test("submerged animals stay near the surface and regain footing as water recedes", () => {
  const w = fixture(["Rabbit", 0]);
  w.waterLevel = 3.8;
  const rabbit = w.animals[0];
  tick(w);
  assert.ok(rabbit.position.y > w.waterLevel - 0.3);
  w.waterLevel = 0;
  tick(w);
  assert.equal(rabbit.position.y, height(rabbit.position.x, rabbit.position.z));
});
