# Shaderland · Wildlands

Explore procedurally generated meadow, pine woods and savanna in third person. From spawn, head left for pine woods or right for savanna. Terrain tiles, tree groves and wildflower patches stream around the explorer. Returning to a location regenerates the same hills and plants.

Use Node 22.12+ and a WebGL 2 browser. Run `npm ci` and `npm run dev`, then open the local Vite URL. Append `?lab` to revisit the original shader experiments with their own controls.

## Exploring

- Walk with WASD or arrow keys. Hold Shift to sprint. Walk straight ahead from spawn to wade and swim in the lake.
- Right-drag to orbit and scroll to zoom. The camera checks the ground and water along its path.
- On touchscreens drag in the left third to move. Pull farther to run. Drag elsewhere to orbit. Tap Bow to switch the right side to aiming, then Orbit to switch back.
- Open the clock to pause the 12-minute day, scrub time, or choose Clear, Rain or Storm. Storm includes lightning flashes.
- Press H to hide or show the interface. Escape closes the settings.

## Wildlife challenge

- Move the pointer over wildlife to see its name and HP. Hold the left mouse button to preview the energy bow arc. Release to fire, or press Escape to cancel. Energy arrows are unlimited.
- A quick shot deals one point and an 80% charge or higher deals two. The preview is fixed at release. Moving animals may escape, and rocks, tree trunks and terrain block shots.
- Each kill scores 25 points per starting HP. Hunt three different species to earn another 150 points. A new round begins immediately. Scores last until reload.
- Rabbits, dogs, deer, wolves, boars, bears, zebras and elephants spawn by habitat weight in `src/world/wildlife.js`. Fish spawn in water. Birds and butterflies are scenery.
- Animals wander and flee. They cannot hurt the player. Defeated animals fade and a replacement can appear elsewhere after eight seconds.

## Development

The components in `src/world` share a mutable simulation object. Frame priorities update time and weather first, then player and camera, then atmosphere, then vegetation and water. Terrain, camera, water depth and movement all sample the same height function in `terrain.js`.

Run `npm test` for camera clearance, spawn, time and weather checks. Run `npm run build` for production and `npx eslint src/world src/App.jsx tests` to lint the meadow. The repository-wide lint command also covers the legacy experiments.
