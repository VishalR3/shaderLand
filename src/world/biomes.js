export const zones = [
  "Meadow",
  "Pinewood",
  "Savanna",
  "Frostwood",
  "Badlands",
  "Autumn Grove",
];
export function climate(x, z) {
  return Math.sin(x * 0.023 + 0.75 * Math.sin(z * 0.021));
}
export function latitude(x, z) {
  return Math.sin(z * 0.016 + 0.21 * Math.sin(x * 0.04));
}
export function biome(x, z) {
  const belt = latitude(x, z),
    value = climate(x, z);
  if (belt < -0.64) return "Frostwood";
  if (belt > 0.64) return value > 0.02 ? "Badlands" : "Autumn Grove";
  return value > 0.54 ? "Savanna" : value < -0.54 ? "Pinewood" : "Meadow";
}
