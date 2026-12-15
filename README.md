# Shaderland · The Meadow

Explore a single procedurally generated grassland in third person. Terrain tiles, tree groves and wildflower patches stream around the explorer. Returning to a location regenerates the same hills and plants.

Use Node 22.12+ and a WebGL 2 browser. Run `npm ci` and `npm run dev`, then open the local Vite URL. Append `?lab` to revisit the original shader experiments with their own controls.

## Exploring

- Walk with WASD or arrow keys. Hold Shift to sprint. Walk straight ahead from spawn to wade and swim in the lake.
- Drag to orbit and scroll to zoom. The camera checks the ground and water along its path.
- On touchscreens drag in the left third to move. Pull farther to run. Drag elsewhere to orbit.
- Open the clock to pause the 12-minute day, scrub time, or choose Clear, Rain or Storm. Storm includes lightning flashes.
- Press H to hide or show the interface. Escape closes the settings.

## Development

The components in `src/world` share a mutable simulation object. Frame priorities update time and weather first, then player and camera, then atmosphere, then vegetation and water. Terrain, camera, water depth and movement all sample the same height function in `terrain.js`.

Run `npm test` for camera clearance, spawn, time and weather checks. Run `npm run build` for production and `npx eslint src/world src/App.jsx tests` to lint the meadow. The repository-wide lint command also covers the legacy experiments.
