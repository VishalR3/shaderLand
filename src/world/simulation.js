import { traversal } from "./traversal.js";
import { ecosystem } from "./ecosystem.js";
import { events } from "./events.js";
import { frontier, grant, give, toast } from "./frontier.js";
import { supplies } from "./supplies.js";
import { expedition } from "./expedition.js";
import { newHunt } from "./game.js";
import { Vector3, MathUtils } from "three";

export function createWorld() {
  const world = {
    ...traversal(),
    ...ecosystem(),
    ...events(),
    ...frontier(),
    ...newHunt(),
    ...supplies(),
    ...expedition(),
    player: new Vector3(),
    sun: new Vector3(),
    time: 0,
    speed: 0,
    hour: 17,
    running: true,
    weather: "Clear",
    day: 1,
    wind: 0.22,
    rain: 0,
    storm: 0,
  };
  world.defaultKeys = { ...world.keys };
  world.onLegend = (g) => {
    const first = !world.legends.has(g.name);
    world.legends.add(g.name);
    world.score += first ? 300 : 50;
    give(world, "Stardust");
    if (first) grant(world, world.legends.size - 1);
    toast(
      world,
      g.name +
        (first ? " discovered · +300 · New charm" : " · +50") +
        " · Stardust secured",
      5,
    );
  };
  return world;
}

export function advance(world, dt) {
  world.time += dt;
  if (world.running) world.hour = (world.hour + dt / 30) % 24;
  const angle = ((world.hour - 6) * Math.PI) / 12;
  const bearing = Math.cos(angle);
  world.sun.set(-0.34 * bearing, Math.sin(angle), 0.94 * bearing).normalize();
  world.day = MathUtils.smoothstep(world.sun.y, -0.18, 0.22);
  const storm = world.weather === "Storm";
  const wet = storm || world.weather === "Rain";
  world.rain = MathUtils.damp(world.rain, wet ? 1 : 0, 1.2, dt);
  world.storm = MathUtils.damp(world.storm, storm ? 1 : 0, 1, dt);
  const breeze = 0.21 + 0.08 * Math.sin(world.time * 0.57);
  world.wind = MathUtils.damp(
    world.wind,
    storm ? 1 : wet ? 0.56 : breeze,
    1,
    dt,
  );
}
