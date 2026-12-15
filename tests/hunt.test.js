import test from "node:test";
import assert from "node:assert/strict";
import { Vector3, Ray } from "three";
import { createWorld } from "../src/world/simulation.js";
import { chooseSpecies, spawn, updateAnimals } from "../src/world/wildlife.js";
import { biome, nearby, separate, randomStream } from "../src/world/habitat.js";
import { height } from "../src/world/terrain.js";
import { arc, center, launch, pick, tickShots } from "../src/world/game.js";

test("habitat transitions and weighted animal pools", () => {
  assert.equal(biome(-45, 0), "Pinewood");
  assert.equal(biome(0, 0), "Meadow");
  assert.equal(biome(45, 0), "Savanna");
  function frequency(zone, name) {
    return Array.from(
      { length: 1000 },
      (_, i) => chooseSpecies(zone, i / 1000).name,
    ).filter((s) => s === name).length;
  }
  assert.equal(frequency("Pinewood", "Elephant"), 0);
  assert.ok(frequency("Savanna", "Elephant") > frequency("Meadow", "Elephant"));
  assert.ok(frequency("Pinewood", "Wolf") > frequency("Meadow", "Wolf"));
  assert.equal(frequency("Meadow", "Zebra"), 0);
});

test("streamed trees and rocks push the player clear even at exact center", () => {
  const objects = nearby(0, 0);
  for (const rock of [true, false]) {
    const o = objects.find((o) => o.rock === rock);
    const position = new Vector3(o.x, o.y, o.z);
    separate(position, 0.31, objects);
    assert.ok(
      position.distanceTo(new Vector3(o.x, o.y, o.z)) >= o.radius + 0.31 - 1e-8,
    );
  }
});

test("land animals stay dry and fish stay in lakes", () => {
  const world = createWorld();
  const random = randomStream(45, 26);
  world.objects = nearby(0, 0);
  world.animals = world.animals.map((_, i) => spawn(world, i, true, random));
  assert.ok(world.animals.some((a) => a?.fish));
  for (let i = 0; i < 200; i++) {
    world.time += 0.05;
    updateAnimals(world, 0.05);
    for (const a of world.animals.filter(Boolean)) {
      const y = height(a.position.x, a.position.z);
      assert.ok(a.fish ? y < 0 : y > 0);
    }
  }
});

const start = new Vector3(0, 6, 0);
function fixture(world, name) {
  const a = {
    kind: { name, size: 1, hp: 2 },
    hp: 2,
    radius: 0.4,
    position: new Vector3(0, 5.31, -9),
  };
  world.animals = [a];
  return a;
}

test("the preview rises above endpoints and cover stops a shot", () => {
  const w = createWorld();
  const a = fixture(w, "Deer");
  const end = center(a, new Vector3());
  const ray = new Ray(start, new Vector3(0, 0, -1));
  assert.equal(pick(w, ray, new Vector3()), a);
  assert.ok(arc(start, end, 1, 0.5, new Vector3()).y > 6);
  w.objects = [{ x: 0, y: 0, z: -5, radius: 0.23, h: 10 }];
  assert.equal(pick(w, ray, new Vector3()), null);
  launch(w, start, end);
  tickShots(w, 1);
  assert.equal(a.hp, 2);
  assert.equal(w.shots.length, 0);
});

test("moving targets can escape and a three-species round awards a single bonus", () => {
  const w = createWorld();
  const a = fixture(w, "Deer");
  launch(w, start, center(a, new Vector3()));
  a.position.x = 5;
  tickShots(w, 1);
  assert.equal(a.hp, 2);
  w.charge = 1;
  for (const name of ["Deer", "Deer", "Wolf", "Boar"]) {
    const next = fixture(w, name);
    launch(w, start, center(next, new Vector3()));
    for (let i = 0; i < 60; i++) tickShots(w, 1 / 60);
    assert.equal(next.hp, 0);
  }
  assert.equal(w.score, 350);
  assert.equal(w.found.size, 0);
});
