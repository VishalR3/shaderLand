import { MathUtils } from "three";
import { height } from "./terrain.js";

const { damp, lerp } = MathUtils;

export function follow(camera, player, input, motion, dt) {
  motion.distance = damp(
    motion.distance,
    input.distance + (input.riding ? 1.8 : 0),
    10,
    dt,
  );
  const anchor = player.y + 1.12 + (input.riding ? 0.87 : 0);
  // Shorten the boom before it crosses a settlement wall or roof.
  let radius = motion.distance * Math.cos(input.pitch);
  for (const o of input.structures || []) {
    if (anchor > o.y + o.h + 0.35) continue;
    const x = o.x - player.x,
      z = o.z - player.z;
    const along = x * Math.sin(input.yaw) + z * Math.cos(input.yaw);
    if (along <= 0 || along > radius + 2.5) continue;
    const square = (o.radius + 0.65) ** 2 - (x * x + z * z - along * along);
    if (square > 0)
      radius = Math.min(radius, Math.max(0.8, along - Math.sqrt(square)));
  }
  const dx = Math.sin(input.yaw) * radius;
  const dz = Math.cos(input.yaw) * radius;
  // Lift the whole sight line over ridges. Allow room for the near plane's
  // corners, terrain interpolation and the waves between samples.
  const nearHalfHeight =
    camera.near * Math.tan(MathUtils.degToRad(camera.fov / 2));
  const clearance =
    0.42 +
    Math.hypot(camera.near, nearHalfHeight, nearHalfHeight * camera.aspect);
  const steps = Math.ceil(radius / 0.22);
  const rise = radius * Math.tan(input.pitch);
  let lift = 0;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const floor = Math.max(
      input.waterLevel ?? 0,
      height(player.x + dx * t, player.z + dz * t),
    );
    // The swimmer's target sits just above the surface. Reserve full
    // clearance only toward the camera end to avoid lifting the view at sea.
    const margin = lerp(0.19, clearance, t);
    lift = Math.max(lift, (floor + margin - anchor) / t - rise);
  }
  motion.lift = Math.max(lift, damp(motion.lift, lift, 8, dt));
  camera.position.set(
    player.x + dx,
    anchor + rise + motion.lift,
    player.z + dz,
  );
  camera.lookAt(player.x, anchor, player.z);
}
