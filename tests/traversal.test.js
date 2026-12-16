import test from "node:test";
import assert from "node:assert/strict";
import { PerspectiveCamera, Vector3 } from "three";
import { createWorld } from "../src/world/simulation.js";
import { height } from "../src/world/terrain.js";
import { follow } from "../src/world/camera.js";
import {
  movePlayer,
  abilities,
  cast,
  cycleMount,
  jump,
  grapple,
} from "../src/world/traversal.js";

function start() {
  const w = createWorld();
  w.player.set(0, height(0, 0), 0);
  return w;
}

function step(w, frames, input = {}) {
  for (let n = 0; n < frames; n++) {
    w.time += 1 / 60;
    movePlayer(w, { x: 0, z: 0, ...input }, 1 / 60);
  }
}

test("double jump, cloud step, then glide and land with momentum", () => {
  const w = start();
  step(w, 30, { z: -1, fast: true });
  jump(w);
  step(w, 24);
  assert.ok(w.speed > 4 && w.velocity.y < 1);
  jump(w);
  step(w, 24);
  jump(w);
  assert.equal(w.clouds.length, 1);
  step(w, 8);
  const vy = w.velocity.y;
  jump(w);
  assert.equal(w.velocity.y, vy);
  step(w, 35, { hold: true });
  assert.ok(w.gliding && w.velocity.y >= -1.6);
  step(w, 250);
  assert.ok(w.grounded && !w.gliding && !w.jumps && !w.clouds.length);
});

test("all ten spells cast from one of three slots, expire and respect cooldown", () => {
  assert.equal(new Set(abilities.map((a) => a.id)).size, 10);
  for (const spell of abilities) {
    const w = start();
    assert.equal(w.slots.length, 3);
    w.slots[1] = spell.id;
    assert.ok(!cast(w, 3));
    assert.ok(cast(w, 1));
    assert.ok(w.effects[spell.id]);
    assert.ok(!cast(w, 1));
    if (spell.id === "blink") assert.equal(w.player.z, -12);
    if (spell.id === "growth") assert.equal(w.leaves.length, 6);
    w.time = w.cooldowns[spell.id];
    step(w, 1);
    assert.ok(!w.effects[spell.id] && !w.leaves.length);
    assert.ok(cast(w, 1));
  }
});

test("echo follows a two-second-old location", () => {
  const w = start();
  w.slots[0] = "echo";
  cast(w, 0);
  step(w, 60, { x: 1 });
  const previous = w.player.clone();
  step(w, 120, { z: -1 });
  assert.ok(w.echoPosition.distanceTo(previous) < 0.08);
});

test("bird can fly, board skims, swimming and frostwalk respect a flood", () => {
  const w = start();
  w.waterLevel = 3.8;
  cycleMount(w);
  assert.equal(w.mount, "bird");
  jump(w);
  step(w, 90, { hold: true });
  assert.ok(w.player.y > 10);
  cycleMount(w);
  assert.equal(w.mount, "board");
  step(w, 130);
  assert.equal(w.player.y, w.waterLevel);
  w.mounted = false;
  step(w, 60);
  assert.ok(w.player.y < w.waterLevel - 0.75);
  w.slots[0] = "frost";
  cast(w, 0);
  step(w, 1);
  assert.equal(w.player.y, w.waterLevel);
  w.frozen = true;
  w.time = 50;
  step(w, 1);
  assert.equal(w.player.y, w.waterLevel);
});

test("a grapple reaches a moving platform and follows it until jumping", () => {
  const w = start();
  const deck = { x: 0, y: 13, z: -13, id: "island", radius: 3 };
  w.platforms.push(deck);
  grapple(w);
  assert.equal(w.hook.target.z, deck.z);
  step(w, 130);
  assert.equal(w.player.y, deck.y);
  const x = w.player.x;
  deck.x += 0.15;
  deck.y += 0.05;
  step(w, 1);
  assert.equal(w.player.x, x + 0.15);
  assert.equal(w.player.y, deck.y);
  jump(w);
  step(w, 1);
  assert.ok(!w.support && w.player.y > deck.y);
});

test("wall runs follow an obstacle tangent and jump away from the wall", () => {
  const w = start();
  w.objects = [{ x: -4.35, z: 0, y: 0, radius: 4, h: 10 }];
  jump(w);
  step(w, 2, { fast: true, z: -1 });
  assert.ok(w.wallRun && w.velocity.z < -7);
  jump(w);
  assert.ok(w.velocity.x > 4 && !w.wallRun);
});

test("near plane remains clear at maximum flood level", () => {
  const camera = new PerspectiveCamera(84, 3.5, 0.05, 450),
    w = start();
  w.waterLevel = 3.8;
  step(w, 2);
  const input = {
    waterLevel: w.waterLevel,
    pitch: 0.025,
    distance: 3.2,
    yaw: 0,
  };
  for (let i = 0; i < 80; i++) {
    input.yaw = i * 0.3;
    follow(camera, w.player, input, { distance: 3.2, lift: 0 }, 1 / 60);
    camera.updateMatrixWorld();
    for (const x of [-1, 1])
      for (const y of [-1, 1]) {
        const q = new Vector3(x, y, -1).unproject(camera);
        assert.ok(q.y > w.waterLevel + 0.074);
      }
  }
});
