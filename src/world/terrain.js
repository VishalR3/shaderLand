// The sum of the component gradient bounds is below 0.51 m/m.
// All systems (including the camera) sample this same continuous surface.
export function height(x, z) {
  return (
    0.78 +
    2.5 * Math.sin(z * 0.082 + 0.39 * Math.sin(x * 0.094) + 0.36) +
    1.45 * Math.sin(x * 0.058 - z * 0.032 + 0.23) +
    0.54 * Math.sin(x * 0.147 + z * 0.08) +
    0.27 * Math.sin(z * 0.23 - x * 0.19)
  );
}
