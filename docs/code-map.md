# Code map

## Rules

- **One source of truth.** Numbers live in `src/config`, maps and missions in JSON, texts in `src/locales`. The code reads them and never repeats them.
- **No comments.** Names carry the meaning.
- **The simplest working solution.** No framework and no layers added just in case.
- **Simulation apart from drawing.** `update(dt)` changes the world, `draw()` only shows it.

## From the address to the game

1. `index.html` shows the loading screen at once, before the rest is downloaded.
2. `src/main.js` checks whether the address has `?mission=`. Without a mission it opens the campaign menu. With one it shows the briefing and only then downloads the game.
3. `src/game.js` loads everything in the order given by `loadOrder`: terrain, models, physics, units, camera, sound. One frame of each camera is drawn behind the loading screen so that the start does not stutter.
4. Pressing START starts the loop.

## One frame

```
simulate(dt)
  updateFlight     the aircraft flies and carries the sight, then aim and camera
  battle.update    shots, tracers, physics, buildings, trees, vehicles, people, effects
  rules.update     victims, radio, threats, sight warning, mission goal, result
updateVisibility   what is visible and in how much detail
battle.draw        writes the visible objects into buffers
thermal.render     the scene into the camera image, then the image onto the screen
updateHud          texts and buttons, only what has changed
```

## Folders in `src`

### `config`: numbers and data

| File | Contents |
|---|---|
| `guns.js` | guns: rate of fire, velocity, spread in milliradians, recoil (`kick`), blast, damage |
| `people.js` | body, walking and running (`gait`), kinds of people, their weapons and pace |
| `vehicles.js` | vehicles, boats, the ferry, vehicle explosions and wrecks |
| `tactics.js` | all tactics: distances, times, retreat thresholds, treating the wounded, convoy, pickups, boats |
| `destruction.js` | strength and traits of buildings, tank explosions, rubble, craters and how they cool, falling trees |
| `assets.js` | models: source file or boxes, size, triangle count, temperature, brightness |
| `goals.js` | mission goal types and their starting numbers |
| `modes.js` | arcade and realistic mode: how much the sight sways (`sway`), spread, reloading, wind, ammunition |
| `quality.js` | low and high quality |
| `scene.js` | temperature range, brightness of flashes and fire, smoke column, order of ground layers, flight, radar, zoom |
| `sound.js` | sound recipes and volume levels |

### `core`: shared basics

| File | Role |
|---|---|
| `state.js` | state visible to the player: time, aircraft, sight, gun, ammunition, camera, result |
| `events.js` | `on` and `emit`, the events between layers |
| `triggers.js` | start conditions: mission time (it runs faster while no enemy is active), metre of the road |
| `radio.js` | messages, so that they do not talk over each other |
| `input.js`, `zoom.js` | mouse, keyboard, touch, touchpad |
| `settings.js`, `profile.js`, `storage.js` | player settings, the quality, mode and sway that follow from them, saving |
| `i18n.js` | `t('key')` returns the text in the chosen language |
| `local.js` | the mission passed from the editor to the game |
| `random.js`, `group.js` | seeded randomness, grouping |

### `world`: the place

| File | Role |
|---|---|
| `terrain.js` | heights from map data, questions about height, water and road |
| `paths.js`, `polygon.js` | roads as curves, inside of the sea outline |
| `ground.js`, `surface.js` | meshes of the ground, roads and sea, and their material |
| `library.js` | loads `models.glb` and gives the models the temperature of the map |
| `objects.js` | places buildings and plants vegetation |
| `cover.js` | finds free cover for people |
| `buildings.js`, `rubble.js`, `trees.js` | destruction and fires: a building sinks in dust and turns into rubble, trees fall over |
| `craters.js` | shell craters: shape, bare earth and heat that cools down |

### `units`: people and vehicles

| File | Role |
|---|---|
| `roster.js` | creates people and squads from mission data |
| `squads.js` | command: orders for a whole squad |
| `soldiers.js` | behaviour of a single soldier |
| `civilians.js` | civilians: walking, fleeing, sheltering, boarding the transport |
| `arrivals.js` | people hidden in a building or a truck, and how they get out |
| `movement.js` | walking, avoiding obstacles, stance |
| `targets.js` | who is an enemy, who is visible, distances |
| `people.js`, `pose.js` | hits, death, drawing, body position and steps |
| `vehicles.js` | convoy, pickups, escaping trucks, vehicle hits |
| `boats.js`, `ferry.js` | floating, boat courses, departure of the ferry and the evacuation truck |

### The rest

| Folder | Role |
|---|---|
| `combat` | `battle.js` puts the whole fight together, next to it the player's shots, people's fire, tracers, effects and blast strength |
| `physics` | the Rapier world: ragdolls, wrecks, rubble |
| `render` | `thermal.js` draws both cameras, `scene.js` sets the sky and moon, `visibility.js` hides what cannot be seen, `flight.js` flies the aircraft and moves the sight, `hash.js` gives noise to the shaders |
| `missions` | mission data, campaign order (`index.js`), goals (`goals.js`), common rules (`rules.js`), player progress and the state of each mission (`progress.js`) |
| `maps` | map data |
| `ui` | campaign menu with map thumbnails (`minimap.js`), briefing (`loader.js`), HUD, pause, result, settings, moving between missions and the menu (`navigation.js`) |
| `audio` | sound synthesis, mixer, aircraft engines |
| `editor` | map and mission editor; `validate.js` guards correctness also in `npm run check` and on saving |
| `locales` | game and editor texts in Polish and English |

Outside `src`: `public/logo.svg` is the logo of the loading screen, menu, HUD and editor, `public/icon.svg` the icon of the page and the installed app, `tools/assets.mjs` builds the models, `tools/check.mjs` checks maps, missions, texts and models, `tools/simulate.mjs` and `tools/study.mjs` play missions without graphics, and `vite.config.js` lets the development server save from the editor.

## Events

| Name | When | Who listens |
|---|---|---|
| `fired`, `reloaded` | the player fires or a gun is reloaded | sound |
| `shot`, `exploded`, `destroyed` | fire on the ground, an explosion, a destroyed vehicle | sound |
| `radio` | a message | sound |
| `finished` | the mission ends | result screen, sound |
| `pause` | the pause button | pause screen |
| `settings` | settings change | language, volume, editor |
| `document`, `opened`, `session` | changes in the editor | editor |

## How the aircraft flies

The aircraft has a position, a heading and a turn rate. An autopilot steers it left around `state.center` along an oval stretched along the wind. Wind and random gusts push it off that path, so no two laps are the same and the range keeps changing. When the player aims further away, the centre moves and the aircraft has to fly there. Until it gets closer, the sight stops at the greatest range, which keeps the edge of the map out of view at normal zoom.

The sight moves with the aircraft from the first second, because a mission starts with the target beside the centre. It turns around the centre as the aircraft circles, and slides out and in along the oval, so the ground moves under the crosshair, faster the further the player aims from the centre. `swings` in `scene.js` adds small random turbulence on top. Recoil lifts the sight and pushes it a little to the side, and only the player brings it back. Turbulence and recoil go through `state.jolt` as shares of the picture height, so they feel the same with every gun.

`sway` in `modes.js` is the share of all this that reaches the sight, and `flight.touch` lowers it on touch screens. Tracking friendlies keeps the sight within a few metres of the squad.

Spread is an angle, so shells land further apart when the range grows. The wind always pushes the aircraft, and `windGrip` decides how much it pushes the shells.

## How soldiers think

A squad thinks every fraction of a second and gives an order, and each soldier carries it out in their own way: looks for cover, lies down under fire, shoots in bursts.

| Order | Behaviour |
|---|---|
| `escort` | marches in formation split into point, middle and rear; after contact takes cover and bounds by teams |
| `guard` | holds a place, and with `sector` and `inner` defends a direction and falls back to a second line |
| `ambush` | lies hidden by the road and opens fire together |
| `advance` | walks around its place until its trigger, then approaches in a wedge or along the road, then assaults |
| `assault` | bounds under covering fire and moves around the flank |
| `withdraw` | retreats by teams after heavy losses, sometimes regroups and returns |
| `scattered` | a broken squad runs away |

Fire suppresses: the closer the shells land, the worse a person shoots and the longer they stay down. Friendlies can be wounded. A comrade then drags the wounded behind cover and only treats them there. Houses block fire and sight, so escorts and defenders react only to enemies they can see. When everyone is wounded, they treat themselves, but slower, and slower still under fire.

Waves do not have to stand on the map from the first second. A squad with `arrival` waits inside a truck or a building and cannot be seen or hit there, but it dies with its hiding place. Friendly squads can arrive too: they take up a guard at the end of their road, near the objective, or where they meet the enemy. While no enemy is active, the clock for `time` triggers runs faster (`rush`), so a player who clears the field early does not wait for the next wave.

People avoid obstacles with `solid: true`, and only those without `low` block fire and sight. A bridge span becomes an obstacle only once destroyed, and a collapsed house stops being one for people. Pickups avoid rubble too.

## How vehicles drive

- **A convoy** stays with its escort, backs off on contact and drives around wrecks.
- **An escaping truck** follows its road to the end. It waits behind a truck ahead of it on the same road. A fresh wreck stops it for `convoy.clearing` seconds, then it drives around.
- **A truck with a squad** follows its road and lets the squad out near the enemy, near the objective or the end of the road, or when a wreck, a parked truck or a destroyed bridge blocks the way.
- **A pickup or motorboat** heads for the nearest target, even across the whole map, and changes position within firing range every few seconds. A pickup with a `road` field stays on that road until the target is in range. A badly damaged motorboat goes back to where it started and then counts as one that has fled.

## The camera image

The scene is drawn into a small image where red means temperature, green brightness and blue smoke density. A separate shader turns it into infrared or night TV with noise and glow. Both cameras therefore see the same data but show different parts of it.

## Performance

- Objects of one kind are drawn together (InstancedMesh).
- Craters are computed by the shader from the moment of impact, so they cool without any work for the processor. Small and large ones have separate pools, so that a 25 mm burst does not erase 105 mm craters.
- The terrain is split into tiles, plants and buildings into sectors. Nothing outside the frame is drawn.
- Every model has two levels of detail, chosen by its size on the screen.
- Low quality only changes the looks. The rules of combat and the number of people stay the same.

## Looking inside from the console

In the development version `window.game` gives access to the state and the battle, and `game.simulate(1 / 30)` moves the mission by one frame. This is a quick way to check how a mission unfolds without playing it. The production version does not have it.
