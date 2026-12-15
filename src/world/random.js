export function randomStream(x, z) {
  let state = Math.imul(x, 73856093) ^ Math.imul(z, 19349663) ^ 9371;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
