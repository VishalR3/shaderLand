import { MathUtils, Vector3 } from "three";
import { height } from "./terrain.js";
import { sprinting } from "./expedition.js";

export const abilities = [
  {
    id: "gravity",
    name: "Gravity shift",
    description: "Launch upward, then drift in low gravity.",
    duration: 7,
  },
  {
    id: "slow",
    name: "Time bubble",
    description: "Slow wildlife in an 18 m sphere.",
    duration: 9,
  },
  {
    id: "echo",
    name: "Echo",
    description: "A spirit double follows your steps two seconds behind.",
    duration: 14,
  },
  {
    id: "blink",
    name: "Blink",
    description: "Teleport 12 m along your view.",
    duration: 0.45,
  },
  {
    id: "call",
    name: "Nature call",
    description: "Invite nearby wildlife to approach.",
    duration: 12,
  },
  {
    id: "frost",
    name: "Frostwalk",
    description: "Freeze the water beneath your feet.",
    duration: 18,
  },
  {
    id: "growth",
    name: "Wild growth",
    description: "Grow a staircase of giant leaves ahead.",
    duration: 24,
  },
  {
    id: "vision",
    name: "Spirit vision",
    description: "See nearby spirits through the landscape.",
    duration: 15,
  },
  {
    id: "wind",
    name: "Windstep",
    description: "Dash ahead, then run with the wind.",
    duration: 6,
  },
  {
    id: "shape",
    name: "Animal transformation",
    description: "Become a fast, high-jumping spirit fox.",
    duration: 18,
  },
];

export function traversal() {
  return {
    slots: ["wind", "gravity", "echo"],
    cooldowns: {},
    activeUntil: {},
    effects: Object.fromEntries(abilities.map(({ id }) => [id, false])),
    mount: "horse",
    heading: 0,
    velocity: new Vector3(),
    grounded: true,
    jumps: 0,
    gliding: false,
    wallRun: 0,
    wallRemaining: 1.3,
    echoPosition: new Vector3(),
    echoTrack: [],
    leaves: [],
    clouds: [],
    hook: null,
    hookReady: 0,
    support: null,
    pulseAt: -10,
  };
}

function notify(w, message, pitch) {
  w.message = message;
  w.until = w.time + 1.8;
  if (pitch) w.sound?.chime(pitch);
}

function stacks(w, key) {
  return w.perks?.[key] ?? 0;
}

function boost(w, speed) {
  w.velocity.x = -Math.sin(w.heading) * speed;
  w.velocity.z = -Math.cos(w.heading) * speed;
}

function launch(w, speed) {
  w.velocity.y = speed;
  w.grounded = false;
  w.support = null;
  w.hook = null;
  w.gliding = false;
}

export function cast(w, index) {
  const spell = abilities.find((a) => a.id === w.slots[index]);
  if (!spell || index < 0 || index >= 3) return false;
  const { id, name, duration } = spell;
  if (w.cooldowns[id] > w.time) {
    notify(w, name + " · " + Math.ceil(w.cooldowns[id] - w.time) + "s");
    return false;
  }
  const repeat = Math.random() < Math.min(0.8, stacks(w, "echo") * 0.18);
  w.activeUntil[id] = w.time + duration * (1 + 0.25 * stacks(w, "chrono"));
  w.cooldowns[id] = repeat ? w.time : w.activeUntil[id] + 5;
  w.effects[id] = true;
  w.pulseAt = w.time;
  const p = w.player;
  if (id === "gravity") launch(w, 10);
  if (id === "echo") {
    w.echoTrack.length = 0;
    w.echoPosition.copy(p);
  }
  if (id === "shape") w.mounted = false;
  if (id === "wind") {
    boost(w, 24);
    w.dashUntil = w.time + 0.26;
  }
  if (id === "blink") {
    p.x -= 12 * Math.sin(w.heading);
    p.z -= 12 * Math.cos(w.heading);
    p.y = Math.max(p.y, height(p.x, p.z), w.waterLevel);
    launch(w, 0);
  }
  if (id === "growth") {
    w.leaves = Array.from({ length: 6 }, (_, i) => ({
      x: p.x - (i + 1) * 2.3 * Math.sin(w.heading),
      y: p.y + (i + 1) * 1.2,
      z: p.z - (i + 1) * 2.3 * Math.cos(w.heading),
      radius: 1.65,
    }));
  }
  notify(w, repeat ? name + " · Echo crystal · Cast again" : name, 760);
  return true;
}

export function cycleMount(w) {
  w.mount = { horse: "bird", bird: "board", board: "horse" }[w.mount];
  w.mounted = true;
  w.rideYaw = w.heading;
  w.hook = null;
  const label = {
    horse: "Moonstride",
    bird: "Skywing · Hold jump to climb",
    board: "Wave rider · Fast on water",
  };
  notify(w, label[w.mount], 610);
}

export function jump(w) {
  if (w.mounted && w.mount === "bird") {
    launch(w, 7);
    return;
  }
  if (w.wallRun) {
    w.jumps = 1;
    w.velocity.x += 6 * w.wallNormal.x;
    w.velocity.z += 6 * w.wallNormal.z;
    w.wallRun = 0;
  } else {
    if (w.jumps >= 3 + stacks(w, "feather")) return;
    w.jumps++;
  }
  if (w.jumps >= 3) {
    w.clouds.push({ ...w.player, until: w.time + 1.3 });
    w.sound?.chime(840);
  }
  launch(w, (w.effects.shape ? 9.5 : 8) + 0.6 * stacks(w, "feather"));
}

export function grapple(w) {
  if (w.hook) {
    launch(w, 6);
    return;
  }
  if (w.time < w.hookReady) return;
  const p = w.player;
  let target,
    best = Infinity;
  for (const o of [...w.platforms, ...w.leaves, ...w.objects]) {
    const dx = o.x - p.x,
      dz = o.z - p.z;
    const d = Math.hypot(dx, dz);
    const y = o.y + (o.h ?? 0);
    if (d < 2 || d > 38 || y < p.y - 1 || y > p.y + 38) continue;
    const dot = -(dx * Math.sin(w.heading) + dz * Math.cos(w.heading)) / d;
    const cost = (1 - dot) * 60 + d * 0.4 - (o.h ? 0 : 8);
    if (dot > 0.65 && cost < best) {
      best = cost;
      target = new Vector3(o.x, y + 1.3, o.z);
    }
  }
  // A wind anchor keeps the grapple useful over open water.
  if (!target)
    target = new Vector3(
      p.x - Math.sin(w.heading) * 16,
      p.y + 7,
      p.z - Math.cos(w.heading) * 16,
    );
  launch(w, 0);
  w.hook = { target, until: w.time + 2.2 };
  w.hookReady = w.time + 2.8;
  w.sound?.chime(490);
}

function tickMagic(w) {
  for (const { id } of abilities) w.effects[id] = w.activeUntil[id] > w.time;
  if (w.mounted && w.effects.shape) {
    w.effects.shape = false;
    w.activeUntil.shape = 0;
  }
  if (!w.effects.growth) w.leaves.length = 0;
  while (w.clouds[0]?.until <= w.time) w.clouds.shift();
  if (w.effects.echo) {
    const track = w.echoTrack;
    const last = track.at(-1);
    if (!last || w.time - last.time >= 0.04)
      track.push({ time: w.time, position: w.player.clone() });
    while (track[1]?.time <= w.time - 2) track.shift();
    w.echoPosition.copy(track[0].position);
    if (track[1])
      w.echoPosition.lerp(
        track[1].position,
        Math.max(
          0,
          (w.time - 2 - track[0].time) / (track[1].time - track[0].time),
        ),
      );
  }
}

function collide(w, run) {
  const p = w.player;
  for (const o of w.objects) {
    if (p.y > o.y + o.h || p.y + 1.6 < o.y) continue;
    const dx = p.x - o.x,
      dz = p.z - o.z;
    const min = (w.mounted ? 0.51 : 0.31) + o.radius;
    if (dx * dx + dz * dz > (min + 0.35) ** 2) continue;
    const d = Math.hypot(dx, dz);
    const nx = d ? dx / d : 1,
      nz = d ? dz / d : 0;
    if (d < min) {
      p.x = o.x + min * nx;
      p.z = o.z + min * nz;
    }
    if (!run || o.h < 1.8 || w.wallRemaining <= 0) continue;
    const side = Math.sign(w.velocity.z * nx - w.velocity.x * nz) || 1;
    w.wallRun = side;
    w.wallNormal = { x: nx, z: nz };
    w.velocity.set(-nz * side * 8, 2.2, nx * side * 8);
  }
}

function platformUnder(w) {
  let top;
  for (const list of [w.platforms, w.leaves])
    for (const s of list) {
      if (s.y > w.player.y + 0.25 || (top && s.y <= top.y)) continue;
      if ((s.x - w.player.x) ** 2 + (s.z - w.player.z) ** 2 <= s.radius ** 2)
        top = s;
    }
  return top;
}

export function movePlayer(w, { x, z, fast, hold }, dt) {
  tickMagic(w);
  dt *= w.timeScale;
  const {
    player: p,
    velocity: v,
    heading: yaw,
    effects,
    mounted,
    waterLevel: sea,
  } = w;
  const bird = mounted && w.mount === "bird";
  const board = mounted && w.mount === "board";
  if (w.resetMotion) {
    v.set(0, 0, 0);
    w.resetMotion = false;
    w.hook = w.support = null;
    w.grounded = false;
    w.jumps = 0;
  }
  if (w.support?.id) {
    const now = w.platforms.find((o) => o.id === w.support.id);
    if (now) {
      p.x += now.x - w.support.x;
      p.y += now.y - w.support.y;
      p.z += now.z - w.support.z;
    }
  }

  const floating = mounted || w.frozen || effects.frost;
  const wet = p.y < sea + 0.2 && height(p.x, p.z) < sea;
  const sprint = sprinting(w, !mounted && fast, dt);
  let speed = sprint ? 6.5 : 3.1;
  if (wet && !floating) speed = sprint ? 3.5 : 2.1;
  if (effects.shape) speed *= 1.9;
  if (mounted) {
    speed = fast ? 15 : 10;
    if (bird) speed = fast ? 19 : 13;
    if (board) speed = wet ? (fast ? 24 : 16) : 5;
  }
  w.gliding = !!hold && !w.grounded && !w.hook && v.y <= 0 && !mounted;
  if (w.gliding) speed = 9 + stacks(w, "feather");
  if (effects.wind) speed *= 1.65;
  if (w.day < 0.35) speed *= 1 + stacks(w, "moon") * 0.22;
  if (wet) speed *= 1 + stacks(w, "water") * 0.3;
  speed *= 1 + (w.storm || 0) * stacks(w, "thunder") * 0.28;
  speed /= Math.max(1, Math.hypot(x, z));
  const drag = w.grounded
    ? board && wet
      ? 3
      : 15
    : bird || w.gliding
      ? 4
      : x || z
        ? 3.6
        : 0.55;
  const breeze = bird || w.gliding ? 2.5 : 0;
  if (!(w.time < w.dashUntil)) {
    v.x = MathUtils.damp(
      v.x,
      (x * Math.cos(yaw) + z * Math.sin(yaw)) * speed + w.breeze.x * breeze,
      drag,
      dt,
    );
    v.z = MathUtils.damp(
      v.z,
      (z * Math.cos(yaw) - x * Math.sin(yaw)) * speed + w.breeze.z * breeze,
      drag,
      dt,
    );
  }
  const lowGravity = effects.gravity || w.event?.id === "gravity";
  v.y = Math.max(-32, v.y - (lowGravity ? 5 : 20) * dt);
  if (w.gliding) v.y = Math.max(-1.6 / (1 + stacks(w, "feather") * 0.25), v.y);
  const phoenix = w.giants[0];
  if (
    phoenix?.name === "Storm Phoenix" &&
    Math.hypot(phoenix.x - p.x, phoenix.z - p.z) < 8 &&
    p.y < phoenix.y + 3
  )
    v.y = Math.max(v.y, 7);
  if (bird) v.y = hold && p.y < 85 ? 8 : Math.max(-2.5, v.y);
  if (w.hook) {
    v.subVectors(w.hook.target, p);
    if (v.length() < 1 || w.time >= w.hook.until) {
      v.setLength(1.5);
      launch(w, 2);
    } else v.setLength(Math.min(27, v.length() / dt));
  }
  w.wallRun = 0;
  const steps = Math.max(1, Math.ceil((v.length() * dt) / 0.25));
  for (let i = 0; i < steps; i++) {
    p.x += (v.x * dt) / steps;
    p.z += (v.z * dt) / steps;
    collide(w, sprint && !w.grounded && !w.hook);
    const platform = platformUnder(w);
    const surface = floating ? sea : sea - 0.81 + 0.045 * Math.sin(w.time * 3);
    const base = Math.max(height(p.x, p.z), surface);
    const floor = Math.max(base, platform?.y ?? -Infinity);
    p.y += (v.y * dt) / steps;
    w.grounded = p.y <= floor || (w.grounded && v.y <= 0 && p.y - floor < 0.19);
    w.support = null;
    if (w.grounded) {
      p.y = floor;
      v.y = 0;
      w.jumps = 0;
      w.wallRemaining = 1.3;
      w.gliding = false;
      if (platform && platform.y >= base) w.support = { ...platform };
    }
  }
  if (w.wallRun) w.wallRemaining -= dt;
  w.speed = Math.hypot(v.x, v.z);
}
