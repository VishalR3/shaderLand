import { Vector3 } from "three";
import { height } from "./terrain.js";

export function newHunt() {
  return {
    animals: Array(32).fill(null),
    retry: new Float32Array(32),
    started: false,
    objects: [],
    shots: [],
    score: 0,
    found: new Set(),
    message: "",
    until: 0,
    draw: null,
    charge: 0,
    target: null,
    aimYaw: 0,
    released: -1,
  };
}

export function center(a, out) {
  return out
    .copy(a.position)
    .setY(a.position.y + (a.fish ? 0.04 : a.kind.size * 0.69));
}

export function blocked(p, objects) {
  if (p.y <= Math.max(-0.13, height(p.x, p.z))) return true;
  return objects.some(
    (o) =>
      p.y <= o.y + o.h && (p.x - o.x) ** 2 + (p.z - o.z) ** 2 < o.radius ** 2,
  );
}

const sample = new Vector3();
export function pick(world, ray, end) {
  let nearest = 48;
  let target = null;
  for (const a of world.animals) {
    if (!a?.hp) continue;
    center(a, sample);
    const d = ray.origin.distanceTo(sample);
    if (
      d >= nearest ||
      ray.distanceSqToPoint(sample) > (a.radius * 1.4 + 0.17) ** 2
    )
      continue;
    nearest = d;
    target = a;
  }
  for (let d = 0.5; d < nearest; d += 0.19) {
    ray.at(d, end);
    if (blocked(end, world.objects)) return null;
  }
  if (target) center(target, end);
  else ray.at(nearest, end);
  return target;
}

// An arcade energy arc. Preview and moving sparks evaluate the same curve.
export function arc(start, end, charge, t, out) {
  const lift = (0.5 + start.distanceTo(end) * 0.082) * (1.5 - charge);
  out.lerpVectors(start, end, t);
  out.y += 4 * lift * t * (1 - t);
  return out;
}

export function launch(world, start, end) {
  const distance = start.distanceTo(end);
  world.shots.push({
    start: start.clone(),
    end: end.clone(),
    charge: world.charge,
    age: 0,
    duration: 0.13 + distance / (24 + world.charge * 28),
    position: start.clone(),
  });
  world.released = world.time;
  world.draw = null;
}

export function tickShots(world, dt) {
  for (let i = world.shots.length - 1; i >= 0; i--) {
    const shot = world.shots[i];
    const steps = Math.ceil(dt * 550);
    for (let j = 0; j < steps; j++) {
      shot.age += dt / steps;
      const t = Math.min(1, shot.age / shot.duration);
      const p = arc(shot.start, shot.end, shot.charge, t, shot.position);
      const wall = blocked(p, world.objects);
      const hit =
        !wall &&
        world.animals.find(
          (a) =>
            a?.hp &&
            center(a, sample).distanceToSquared(p) <
              (a.radius * 1.24 + 0.11) ** 2,
        );
      if (hit) {
        hit.hp = Math.max(0, hit.hp - (shot.charge >= 0.8 ? 2 : 1));
        hit.flash = world.time + 0.16;
        hit.scared = world.time + 1.5;
        let text = hit.kind.name + " · " + hit.hp + " HP";
        if (!hit.hp) {
          hit.death = world.time;
          const {x,z}=hit.position;
          world.drops.push({x,z,key:"Food",until:world.time+120});
          if(!hit.fish)world.drops.push({x:x+.45,z,key:"Hide",until:world.time+120});
          const reward = hit.kind.hp * 25;
          world.score += reward;
          world.found.add(hit.kind.name);
          text = hit.kind.name + " +" + reward;
          if (world.found.size === 3) {
            world.score += 150;
            world.found.clear();
            text = "Challenge complete · +150 bonus";
          }
        }
        world.message = text;
        world.until = world.time + 1.7;
        world.sound?.chime(hit.hp ? 470 : 820);
      }
      if (hit || wall || t === 1) {
        world.shots.splice(i, 1);
        break;
      }
    }
  }
}
