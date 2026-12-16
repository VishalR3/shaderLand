import test from "node:test";
import assert from "node:assert/strict";
import { createWorld, advance } from "../src/world/simulation.js";
import { eventTypes, startEvent, updateEvents } from "../src/world/events.js";
import { drawGiant } from "../src/world/giants.js";

function tick(w, dt) {
  advance(w, dt);
  updateEvents(w, dt);
}

test("a complete natural event rotation visits all ten events and retires temporary platforms", () => {
  const w = createWorld(),
    visited = new Set(),
    giants = new Set();
  for (let i = 0; i < 10; i++) {
    w.time = w.nextEvent;
    tick(w, 0.1);
    visited.add(w.event.id);
    giants.add(w.giants[0].name);
    assert.ok(Number.isFinite(w.giants[0].y));
    tick(w, w.event.remaining);
    assert.equal(w.event, null);
    assert.equal(w.giants.length, 0);
    assert.equal(w.platforms.length, 0);
  }
  assert.equal(visited.size, 10);
  assert.equal(giants.size, 7);
});

test("each legendary has a finite model and one encounter callback per event", () => {
  for (const type of eventTypes) {
    const w = createWorld();
    let met = 0,
      shapes = 0;
    w.onLegend = (g) => {
      assert.equal(g.name, type.giant);
      met++;
    };
    assert.ok(startEvent(w, type.id));
    assert.equal(met, 0);
    const g = w.giants[0];
    w.player.set(g.x, g.y, g.z);
    for (let i = 0; i < 3; i++) tick(w, 0.1);
    assert.equal(met, 1, type.id);
    function part(color, ...args) {
      assert.ok(color && args.every(Number.isFinite));
      shapes++;
    }
    drawGiant(
      { ball: part, log: part, gem: part, star: part, box: part, ring: part },
      g,
      1.25,
    );
    assert.ok(shapes > 10);
  }
});

test("meteor impacts drop exactly once, and floating treasure requires altitude", () => {
  const w = createWorld();
  startEvent(w, "meteor");
  tick(w, 1.99);
  assert.equal(w.drops.length, 0);
  for (let i = 0; i < 770; i++) tick(w, 0.1);
  assert.equal(w.drops.length, w.event.points.length);
  assert.ok(w.drops.every((d) => d.key === "Stardust"));
  startEvent(w, "island");
  const { x, z } = w.event;
  w.player.set(x, 0, z);
  tick(w, 0.1);
  assert.equal(w.event.cache, undefined);
  const top = w.platforms.find((p) => p.id === "island");
  w.player.y = top.y;
  const before = w.drops.length;
  tick(w, 0.1);
  tick(w, 0.1);
  assert.equal(w.drops.length, before + 2);
  assert.ok(w.drops.at(-1).y > 10);
});

test("flood recedes after interruption, rift speed is local and weather effects decay", () => {
  const w = createWorld();
  w.weather = "Fog";
  startEvent(w, "flood");
  tick(w, 12);
  assert.equal(w.waterLevel, 3.8);
  assert.ok(w.mist > 0.9);
  w.weather = "Snow";
  startEvent(w, "rift");
  tick(w, 10);
  assert.equal(w.waterLevel, 0);
  assert.equal(w.timeScale, 1);
  assert.ok(w.snow > 0.9 && w.mist < 0.1);
  w.player.set(w.event.x, 0, w.event.z);
  tick(w, 0.1);
  assert.notEqual(w.timeScale, 1);
  startEvent(w, "gravity");
  tick(w, 0.1);
  assert.equal(w.timeScale, 1);
  assert.equal(w.platforms.length, 13);
  assert.ok(w.breeze.length() > 0.95);
});

test("the aurora respects a paused clock and leads the stag to one cache", () => {
  const w = createWorld();
  w.hour = 12;
  w.running = false;
  startEvent(w, "aurora");
  tick(w, 35);
  tick(w, 1);
  assert.equal(w.hour, 12);
  assert.ok(w.day < 0.1);
  assert.equal(w.platforms.length, 23);
  assert.equal(w.giants[0].x, w.event.points.at(-1).x);
  assert.equal(w.drops.length, 2);
  tick(w, 44);
  assert.equal(w.day, 1);
});

test("rain raises the water and awakening tremors offer a route to the canopy", () => {
  const w = createWorld();
  w.rain = 1;
  updateEvents(w, 1);
  assert.ok(w.waterLevel > 0);
  startEvent(w, "awakening");
  const g = w.giants[0];
  w.player.set(g.x, g.y, g.z);
  updateEvents(w, 0.05);
  assert.ok(w.velocity.y > 0);
  w.support = { id: g.id };
  updateEvents(w, 0.1);
  updateEvents(w, 0.1);
  assert.equal(w.vault.Artifact, 1);
});
