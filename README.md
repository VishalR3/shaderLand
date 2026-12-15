# Shaderland · Wildlands

Explore procedurally generated meadow, pine woods and savanna in third person. From spawn, head left for pine woods or right for savanna. Terrain tiles, tree groves and wildflower patches stream around the explorer. Returning to a location regenerates the same hills and plants.

Use Node 22.12+ and a WebGL 2 browser. Run `npm ci` and `npm run dev`, then open the local Vite URL. Append `?lab` to revisit the original shader experiments with their own controls.

## Expedition controls

Start or pause with the menu. Escape pauses and resumes the game. Open **Keybindings** to change keyboard actions. Assigning a key already in use swaps the two bindings. Settings and expedition progress last until the page reloads.

| Default | Action |
| --- | --- |
| WASD or arrows | Walk or swim |
| Shift | Sprint until stamina runs out |
| B | Draw the bow or stow it on the backpack |
| Left drag | Orbit while stowed |
| Space + pointer movement | Look around without clicking, even with the bow drawn |
| Q / E, horizontal scroll, or right drag | Orbit either way |
| X | Turn the camera 180 degrees |
| Vertical scroll | Zoom |
| F | Rest at a camp or explore a nearby landmark |
| P | Enter or exit Photo Mode |
| H / M | Toggle HUD / mute |

On touchscreens drag in the left third to move. Pull farther to run. Drag elsewhere to orbit with the bow stowed. Use the HUD buttons to toggle equipment or interact with a nearby location.

Use the clock to adjust time, pause the 12-minute day or change the weather. Storms include lightning flashes. Spatial audio starts on entering the world. Adjust volume from the menu.

## Camps and landmarks

Follow the direction marker to the nearest landmark. Lookouts and ruins give 75 points on first exploration. Camps are safe zones. Rest to restore health and stamina, bank points and set a respawn location. If health reaches zero, return to the last camp with the banked score and a fresh species challenge. The starting camp is east of spawn.

Photo Mode freezes the simulation. Drag to orbit, zoom, adjust the field of view or set a focus distance for depth of field. Set focus to zero to disable blur. The grid and controls are excluded from PNG exports. Use Hide player for landscape shots.

## Wildlife challenge

- With the bow drawn, move the pointer over wildlife to see its name and HP. Hold the left mouse button to preview the energy bow arc. Release to fire, or press Escape to cancel. Energy arrows are unlimited.
- A quick shot deals one point and an 80% charge or higher deals two. The preview is fixed at release. Moving animals may escape, and rocks, tree trunks and terrain block shots.
- Each kill scores 25 points per starting HP. Hunt three different species to earn another 150 points. A new round begins immediately. Scores last until reload.
- Rabbits, dogs, deer, wolves, boars, bears, zebras and elephants spawn by habitat weight in `src/world/wildlife.js`. Fish spawn in water. Birds and butterflies are scenery.
- Wolves alert nearby pack members and bears chase approaching players. Other animals wander and flee. Defeated animals fade and a replacement can appear elsewhere after eight seconds.

## Development

The components in `src/world` share a mutable simulation object. Frame priorities update time and weather first, then player and camera, then atmosphere, then vegetation and water. Terrain, camera, water depth and movement all sample the same height function in `terrain.js`.

Distant tiles use a coarser triangulation with matching borders. The game reduces pixel density and landmark detail if the frame rate drops.

Run `npm test` for expedition, camera, wildlife and simulation checks. Run `npm run build` for production and `npx eslint src/world src/App.jsx tests` to lint the meadow. The repository-wide lint command also covers the legacy experiments.
