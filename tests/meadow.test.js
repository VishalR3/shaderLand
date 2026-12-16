import assert from "node:assert/strict";
import test from "node:test";
import { PerspectiveCamera, Vector3 } from "three";
import { height } from "../src/world/terrain.js";
import { advance, createWorld } from "../src/world/simulation.js";
import { follow } from "../src/world/camera.js";

test("the explorer starts on land facing a swimmable lake", () => {
  assert.ok(height(0, 0) > 1);
  assert.ok(height(0, -23) < -0.76);
});

test("pausing the clock keeps weather and animation running", () => {
  const world = createWorld();
  world.hour = 23.99;
  advance(world, 0.6);
  assert.ok(world.hour < 0.02);
  assert.equal(world.day, 0);
  world.running = false;
  world.weather = "Storm";
  const hour = world.hour;
  advance(world, 6);
  assert.equal(world.hour, hour);
  assert.ok(world.time > 6 && world.rain > .99 && world.storm > .99);
  world.hour = 12;
  world.weather = "Clear";
  advance(world, 6);
  assert.ok(world.rain < .01 && world.storm < .01);
  assert.equal(world.day, 1);
});

test("camera sight line and near plane clear hills and maximum waves", () => {
  const camera = new PerspectiveCamera(58, 1, .05, 450);
  const player = new Vector3(), point = new Vector3();
  function check(p) {
    assert.ok(p.y > Math.max(.074, height(p.x, p.z) + .02));
  }
  for (let i = 0; i < 10000; i++) {
    const x = 400 * Math.sin(i * 3.7), z = 400 * Math.cos(i * 1.4);
    player.set(x, Math.max(-.855, height(x, z)), z);
    const input = { yaw: i * 2.4, distance: i % 2 ? 3.2 : 9, pitch: i % 3 ? .025 : 1.05 };
    camera.aspect = [.5, 1.6, 3.5][i % 3];
    camera.updateProjectionMatrix();
    follow(camera, player, input, { distance: input.distance, lift: 0 }, 1 / 60);
    camera.updateMatrixWorld();
    for (const u of [-1, 1]) for (const v of [-1, 1]) {
      check(point.set(u, v, -1).unproject(camera));
    }
    for (let j = 0; j <= 60; j++) {
      check(point.set(x, player.y + 1.12, z).lerp(camera.position, j / 60));
    }
  }
});

test("the camera stops before a newly built cabin behind the player",()=>{
 const camera=new PerspectiveCamera(58,1.6,.05,450);
 const player=new Vector3(10,height(10,-1),-1);
 follow(camera,player,{distance:5.3,pitch:.18,yaw:0,structures:[{x:10,y:player.y,z:3,radius:1.45,h:3.8}]},{distance:5.3,lift:0},.016);
 assert.ok(camera.position.z<1);
});
