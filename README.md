# Shaderland · Wildlands

Ride through six habitats. From the starting meadow, travel left to Pinewood or right to Savanna. Cross the lake ahead for Frostwood. Travel behind spawn to find Badlands to the east and Autumn Grove to the west. Terrain tiles, tree groves and wildflower patches stream around the explorer. Returning to a location regenerates the same hills and plants.

Use Node 22.12+ and a WebGL 2 browser. Run `npm ci` and `npm run dev`, then open the local Vite URL. Append `?lab` to revisit the original shader experiments with their own controls.

## Expedition controls

Start or pause with the menu. Escape pauses and resumes the game. Open **Keybindings** to change keyboard actions. Assigning a key already in use swaps the two bindings. The camp chest, coins, upgrades, collection and contract history stay in this browser using local storage. Reloading resets carried items, active contracts, position, score and bindings.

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
| F | Rest and open the camp board, or inspect a landmark |
| R | Summon or dismiss Moonstride |
| G | Gather the nearest highlighted pickup |
| I | Open or close the pack and field journal |
| P | Enter or exit Photo Mode |
| H / M | Toggle HUD / mute |

On touchscreens drag in the left third to move. Pull farther to run. Drag elsewhere to orbit with the bow stowed. Use the HUD buttons to toggle equipment or interact with a nearby location.

Use the clock to adjust time, pause the 12-minute day or change the weather. Storms include lightning flashes. Spatial audio starts on entering the world. Adjust volume from the menu.

## Camps and landmarks

Follow the marker to a nearby camp. The marker prioritizes nearby interactions and your current contract. Lookouts and ruins give 75 points on first exploration. Camps are safe zones. Rest to restore health and stamina, bank points and set a respawn location. If health reaches zero, return to the last camp with the banked score and a fresh species challenge. The starting camp is east of spawn.

Photo Mode freezes the simulation. Drag to orbit, zoom, adjust the field of view or set a focus distance for depth of field. Set focus to zero to disable blur. The grid and controls are excluded from PNG exports. Use Hide player for landscape shots.

## Field journal and trading

Moonstride gallops with Shift, skims over lakes and needs no fuel or stamina. Dismounting in deep water returns you to swimming. With the bow equipped the explorer follows the camera, including when mounted. While aiming, move the pointer toward either screen edge to keep turning.

Pickups include green herbs, amber wood, red food and violet habitat gems. Wildlife leaves supplies behind. Inspect ruins for artifacts. Each backpack slot holds up to five of one item. Death clears carried items, so use **Pack → Store everything** at camp. The shared chest supports withdrawals and trading. Banking all six distinct gems earns 150 coins.

Use food and salves from the pack. Craft salves, larger bags, a protective coat, a camp kitchen and stamina-saving boots at the workshop. Materials come from the pack first, then the chest.

## Contracts

Camps offer three jobs at a time. Take one, follow it in the journal and claim payment at any camp. The board rotates after each payout.

| Contract | Requirement |
| --- | --- |
| Wild remedies | Gather five herbs after acceptance |
| Lost arches | Inspect three distinct ruins |
| Across the divide | Visit three habitats without dying |
| First light | Save a photo with a living elephant in view within 32 m from 05:00 to before 07:00 |
| Eyes in the pines | Keep two wolves in view within 32 m for three uninterrupted seconds |
| Night watch | Be in Pinewood at 18:00 and stay there until 06:00 without dying or skipping time |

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
