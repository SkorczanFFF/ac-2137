# Code map

## Rules

- **One source of truth.** Everything about one building, vehicle body or tree is one entry in `src/models/models.json`: its shape, strength, rooms and windows. Other numbers that shape the game live in `src/config`, maps and missions in JSON, texts in `src/locales`. The code reads them and never repeats them. A technical number that only one file needs is a constant at its top.
- **Almost no comments.** Names carry the meaning. A comment is only for a reason that the code cannot show.
- **The simplest working solution.** No framework and no layers added just in case.
- **Simulation apart from drawing.** `update(dt)` changes the world, `draw()` only shows it.

## From the address to the game

1. `index.html` shows the loading screen at once, before the rest is downloaded.
2. `src/main.js` checks whether the address has `?mission=`. Without a mission it opens the campaign menu. With one it shows the briefing and only then downloads the game.
3. `src/game.js` loads everything in the order given by `loadOrder`: terrain, models, physics, units, camera, sound. The first four steps and `simulate` come from `src/simulation.js`, which needs no screen, so `tools/simulate.mjs` starts and moves a battle exactly like the game. One frame of each camera is drawn behind the loading screen so that the start does not stutter.
4. Pressing START fills the screen on a phone and starts the loop. When thirty frames in a row fail, the game pauses and the loading screen comes back with the error and a button to start again.

## One frame

```
simulate(dt)
  updateFlight     the aircraft flies and carries the sight, then aim and camera
  weather.update   thickness, the band of a squall, flashes
  battle.update    shots, tracers, physics, buildings, trees, vehicles, people, effects
  rules.update     victims, radio, threats, sight warning, mission goal, result
updateVisibility   what is visible and in how much detail
sky                moonlight, dimmed by the weather and moved by a flash
battle.draw        writes people, vehicles, tracers and effects into buffers
shadows.follow     the moon shadows go where the sight points (high quality)
thermal.render     the scene into the camera image, then the image onto the screen
sound.update       rain and wind as loud as the weather is thick
updateHud          texts and buttons, only what has changed
```

## Folders in `src`

### `config`: numbers and data

| File | Contents |
|---|---|
| `conditions.js` | what each start condition takes and needs, and which of them wreck, for the check, the editor and the contracts |
| `guns.js` | guns: rate of fire, velocity, spread in milliradians, recoil (`kick`), blast, damage; which of them get stronger or faster in free fire (`boosts`) and which are only there (`free`, `gunsFor`) |
| `people.js` | body, walking and running (`gait`), kinds of people, their weapons and pace |
| `vehicles.js` | vehicles, boats, the ferry, trains, tyre tracks, vehicle explosions and wrecks |
| `tactics.js` | all tactics: distances, times, retreat thresholds, treating the wounded, convoy, pickups, boats |
| `destruction.js` | rules that all buildings share: frames, rooms, loads and falls, and `buildings`, their strength read from `models.json`; tank explosions, the push of a blast, materials and rubble, craters and how they cool, falling and swaying trees |
| `assets.js` | gives the game the models from `src/models`, their groups in the editor (`kinds`) and the kinds of surface on high quality (`skins`) |
| `ground.js` | kinds of ground on high quality (soil, sand, snow) and how a map gets its own, and the crops of the fields |
| `wildfire.js` | burning crops: what lights them, how fast the fire runs in the wind, how it looks, its smoke, and when people run from it |
| `ice.js` | ice: how long it holds a vehicle, what breaks it, how things sink, and its look with the cracks |
| `goals.js` | mission goal types, their starting numbers and the names of the optional ones |
| `limits.js` | the smallest and largest numbers allowed in maps and missions, and the longest texts |
| `languages.js` | languages of the texts |
| `order.json` | order of the missions and contracts in the menu, written by the editor too |
| `modes.js` | arcade and realistic mode: how much the sight sways (`sway`), spread, reloading, wind, ammunition |
| `keys.js` | letters of the keys for the camera, tracking, polarity, zoom and pause, for the game and the hints on its buttons; the texts under `controls.mouse` and the README repeat them by hand |
| `quality.js` | low and high quality: lines of the camera image, edge smoothing, shadows, limits of particles and rubble |
| `scene.js` | temperature range, brightness of flashes and fire, street lamps and windows, size of lanes, kerbs and tram tracks, the width above which a plain road is concrete, light of explosions, moon shadows, smoke and soot, water thrown up by shells, order of ground layers, flight, radar, zoom |
| `sound.js` | sound recipes and volume levels |
| `weather.js` | kinds of weather: veil, drops and flakes, light and sound of each, how fast it changes, squalls, lightning, snow on roofs, how much worse people shoot in it |

### `core`: shared basics

| File | Role |
|---|---|
| `state.js` | state visible to the player: time, aircraft, sight, gun, ammunition, camera, city lights (`lights`, from 1 to 0), stages that have begun, result |
| `events.js` | `on` and `emit`, the events between layers |
| `triggers.js` | start conditions: mission time (it runs faster while no enemy is active), metre of the road or of the transport's route, stage and its time, what happened at a mark |
| `marks.js` | which things and buildings lie in a marked place, and the targets of a contract; it needs no 3D engine, so the menu uses it too |
| `radio.js` | messages, so that they do not talk over each other |
| `input.js`, `zoom.js` | mouse, keyboard, touch, touchpad |
| `device.js` | whether the player uses a touch screen, and whether the system asks for less motion |
| `settings.js`, `profile.js`, `storage.js` | player settings, the quality, mode and sway that follow from them, saving |
| `i18n.js` | `t('key')` returns the text in the chosen language; `useTexts` adds the texts of a mission passed from the editor |
| `local.js` | the mission passed from the editor to the game, with its map and texts |
| `random.js`, `group.js` | seeded randomness, grouping |

### `world`: the place

| File | Role |
|---|---|
| `terrain.js` | heights from map data, questions about height, water and road |
| `roofs.js` | places to stand on a roof, and how high what is left of it reaches |
| `lakes.js`, `slopes.js` | water at its own level and how a flood rises in it, the ground shaped to lakes, high roads and high yards |
| `paths.js`, `polygon.js` | roads and tracks as curves, distance from the outlines of the sea and ponds, and the `bank` that people and vehicles keep away from |
| `hull.js` | the turned box of a long obstacle: how far a point is from it, who is near it and what line crosses it |
| `fields.js` | farmland: the ground inside an outline, drawn once more with the rows and shade of its crop |
| `yards.js` | paved yards and quays: a flat concrete slab with a kerb and a wall down to the water |
| `rails.js` | railway tracks on the ground, all in one mesh |
| `weather.js` | the weather without drawing: how thick it is at a place and a moment, the band of a squall, changes between stages, flashes, how well people hit in it |
| `ground.js`, `surface.js` | meshes of the ground, roads, sea and lakes; `surface.js` builds them from lists or from the land under an outline and gives them their material |
| `wildfire.js` | fire in a dry crop: one map of the times when it comes to each place, planned a little ahead, which the rules and the picture both read; who lit it, who runs from it, what it burns and how much grain is left |
| `ice.js`, `thaw.js` | ice on the water: one map of how near an edge is and how weak the ice is, which the rules and the picture both read; holes, channels and the break-up, who is cut off |
| `frozen.js`, `cracks.js` | how ice looks: the sea and the ice on it in one material, and long cracks as thin strips, drawn once when the map loads |
| `streets.js`, `strip.js` | city streets: a texture with the distance to the nearest kerb and the light of the lamps, which the material of the land turns into asphalt and pavements, and strips laid over it with markings and tram tracks; a strip of triangles along a curve, for roads, markings and rails |
| `facades.js` | divides the walls of buildings into floors and windows |
| `detail.js`, `soil.js` | close look of land, roads and water on high quality, the concrete of yards and wide roads on both, and the textures it is painted with |
| `library.js` | loads `models.glb` and gives the models the temperature of the map and, on high quality, their kind of surface |
| `objects.js` | places buildings and lamp posts and plants vegetation; `standing` says how a model stands, for whatever moves it later too |
| `cover.js` | what stands near a point, and free cover for people |
| `pours.js` | the stream that feeds a flood, only a picture |
| `lifts.js` | the span of a lift bridge: the way up, the drop, and who is on it or under it |
| `buildings.js`, `rubble.js`, `gravel.js`, `trees.js` | destruction and fires: a building sinks in dust, topples or bursts and turns into rubble, which later explosions move again, trees and lamp posts near a blast fall over, the posts go dark, and trees further out sway |
| `wrecks.js` | burnt-out vehicles: draws all that drive or have burnt out, turns a parked one into a wreck and throws it at each blast |
| `debris.js` | what a model breaks into, worked out from its shapes and materials without drawing anything |
| `plans.js`, `loads.js`, `scars.js` | big buildings as plain rooms: which rooms a model has, what each storey carries and when it gives way, damage from before the mission |
| `ruins.js`, `falls.js`, `masonry.js` | damaged big buildings: opening rooms and drawing them, the fire that goes from room to room, how a part leans, topples or comes down, floors, walls and rubble as boxes |
| `craters.js` | shell craters: shape, bare earth and heat that cools down; on water the foam a shell leaves |

### `units`: people and vehicles

| File | Role |
|---|---|
| `roster.js` | creates people and squads from mission data |
| `squads.js` | command: orders for a whole squad |
| `soldiers.js` | behaviour of a single soldier |
| `civilians.js` | civilians: walking, fleeing, sheltering, boarding the transport |
| `arrivals.js` | people hidden in a building or a truck, how they get out, and boarding the transport |
| `movement.js` | walking, avoiding obstacles, stance |
| `targets.js` | who is an enemy, who is visible, who is inside a building, distances |
| `people.js`, `pose.js` | hits, death, drawing, body position and steps |
| `vehicles.js` | convoy, pickups, escaping trucks, vehicle hits |
| `tracks.js` | warm tyre tracks, high quality only |
| `floods.js` | when a flood starts, who runs from it and where to, what it drowns |
| `wayfinder.js` | the dry way of called people round water and over rubble, and if there is one (`crossable`) |
| `upstairs.js`, `lifeboats.js` | who climbs a house in a flood, waits on its roof and falls with it, and the boats that fetch them |
| `boats.js`, `ferry.js` | floating, boat courses, what closes a line on the water, departure of the ferry and the evacuation truck, and ships on a waterway |
| `footing.js` | vehicles on ice: the time they stand, the cracks under them, sinking |
| `trains.js` | trains on their tracks: start, braking, cut off wagons, where a train stopped |

### The rest

| Folder | Role |
|---|---|
| `combat` | `battle.js` puts the whole fight together, next to it the player's shots (`weapons.js`), people's fire (`firefight.js`), `tracers.js` and `blast.js` with the damage and the push of an explosion (`feltFrom` in `world/buildings.js` says how much of it gets past the buildings); `effects.js` draws flashes, fire and smoke on low quality and leaves fire and smoke to `blaze.js` (what burns) and `billows.js` (how it is drawn) on high; `splash.js` throws up water and `fragments.js` glowing fragments on both |
| `physics` | the Rapier world (`physics.js`): ragdolls, wrecks, rubble; `solids.js` makes the trunks, rocks and buildings around a fresh ragdoll or a thrown wreck solid until it comes to rest |
| `render` | `thermal.js` draws both cameras, `scene.js` sets the sky and moon, `shadows.js` casts the moon shadows, `weather.js` draws the weather as a part of the camera pass, moves the light in a flash and covers roofs with snow, `skin.js` adds surface detail to the models, `windows.js` lights the windows, `holes.js` cuts open rooms out of a model, `visibility.js` hides what cannot be seen, `flight.js` flies the aircraft and moves the sight, `blending.js` says how glowing and solid things mix with the smoke behind them, `hash.js` gives noise to the shaders and `noise.js` to the textures |
| `models` | `models.json` holds everything about every model: shapes, strength, rooms and windows, `geometry.js` draws them near and far without files or Node, so the build and a page can both use it, `outline.js` tells how far its shapes reach, `validate.js` says what a correct model is |
| `missions` | mission data (`index.js` lists and loads it), contracts of the wrecking mode (`contracts`), what is a contract and what is free fire, the place in the menu and the folder of a mission (`order.js`), its texts among those of the game (`texts.js`), goals (`goals.js`), common rules, a bridge down or a channel closed on the way and the change of stages (`rules.js`), stages of a mission as one list (`stages.js`), player progress, the ticks of the contracts and the state of each mission (`progress.js`), what a correct map and mission is (`validate.js`, also for `npm run check` and saving) |
| `maps` | map data; `index.js` loads the map of a mission, and `furnish.js` adds the buildings that a contract brings along |
| `ui` | campaign menu with map thumbnails (`minimap.js`), briefing (`loader.js`), HUD, pause, result, settings, the cards and ticks of the contracts (`contract.js`), which buildings a contract marks (`plan.js`) and their marks over the picture (`signs.js`), moving between missions, the menu and the editor (`navigation.js`), full screen and the notice to turn the phone (`fullscreen.js`), the sliders of the settings and of the guns in free fire (`sliders.js`), icons shared with the editor (`icons.js`); `screen.js` shows one screen at a time, and the screens share the dial with its legend (`dial.js`), the mission counters (`report.js`) and numbers as text (`format.js`) |
| `audio` | sound synthesis (`synth.js`), the mixer (`mixer.js`), aircraft engines (`engines.js`), the rain, the wind and the roar of burning crops (`outside.js`), and `sound.js`, which plays the events of the game |
| `editor` | map and mission editor, started by `main.js`. The mission: the open one with its draft and undo (`document.js`), choosing one to start from (`catalog.js`), the list of missions, opening, saving and loading (`files.js`; `format.js` writes the JSON), its texts, radio messages and place in the menu (`words.js`), the goal of a contract (`contract.js`), checking and messages (`problems.js`, `describe.js`), trying it out (`play.js`). The map: what lies on it (`items.js`), what it is called (`names.js`), placing and changing it (`tools.js`), drawing roads, tracks, waterways and outlines point by point (`drawing.js`), the kinds of outlines such as fields, yards and lakes (`outlines.js`), the heights of roads (`heights.js`) and of the ground (`ground.js`), the place of the moon (`moon.js`), roads and metres along them and along the transport's route (`marks.js`), stages and marked places with their lists, forms and points (`story.js`), the form of any trigger (`when.js`), ice that breaks up by plan (`breaks.js`), the weather of the map and of a stage with its squall (`weather.js`), floods (`floods.js`), burning grain and the wind (`wildfire.js`), groups, vehicles, trains, lifts and losses (`units.js` changes them, `unit-rules.js` says which field goes with which kind and order, `unit-forms.js` has their forms, `unit-handles.js` what can be dragged and which routes are drawn), who uses the name of a stage or a place (`links.js`), the drawn world (`world.js`), the marks over it (`overlay.js`), mouse and fingers (`pointer.js`), the visible part (`view.js`). The screen: what is open and selected (`session.js`), the bar, layers and keys (`bar.js`), the panel of a layer (`panel.js`), the form of one item (`forms.js`, `fields.js`), the selected item and its buttons (`selection.js`), dialogs (`dialog.js`), making elements (`dom.js`), texts (`texts.js`); `editor.css` has one layout for a desktop and one for a phone |
| `locales` | game and editor texts in Polish and English |

Outside `src`: `public/logo.svg` is the logo of the loading screen, menu and editor, `public/icon.svg` the icon of the page and the installed app, with PNG copies for phones, `public/share.jpg` the picture shown with a link to the game, `tools/assets.mjs` builds the models, `tools/check.mjs` checks maps, missions, texts and models, `tools/fingerprint.mjs` tells it whether the built models are older than their data and code, `tools/simulate.mjs` and `tools/study.mjs` play missions without graphics, and `vite.config.js` lets the development server save a mission from the editor, with its map, texts and place in the menu, and puts the public address in place of `%SITE%` and the description from `public/manifest.webmanifest` in place of `%ABOUT%` in `index.html`. Vercel gives that address to the build; a local build gets paths without a domain.

## Events

| Name | When | Who listens |
|---|---|---|
| `fired`, `reloaded` | the player fires or a gun is reloaded | sound |
| `shot`, `exploded`, `destroyed` | fire on the ground, an explosion, a destroyed vehicle | sound |
| `cracked` | a tall building leans, a dam starts to leak or ice cracks under a vehicle | sound |
| `collapsed` | the top of a tall building or a lift bridge comes down | sound |
| `thunder` | lightning | sound |
| `radio` | a message | sound |
| `finished` | the mission ends | result screen, then the game stops behind it; sound |
| `pause` | the pause button | pause screen |
| `settings` | settings change | language, volume, editor |
| `document`, `opened`, `session` | changes in the editor | editor |

## How the aircraft flies

The aircraft has a position, a heading and a turn rate. An autopilot steers it left around `state.center` along an oval stretched along the wind. Wind and random gusts push it off that path, so no two laps are the same and the range keeps changing. When the player aims further away, the centre moves and the aircraft has to fly there. Until it gets closer, the sight stops `flight.reach` metres from the centre. It never leaves `area` either (a contract at the edge of the map widens it, see `areaOf` in `src/missions/order.js`), which keeps the edge of the map out of view at normal zoom.

The sight moves with the aircraft from the first second, because a mission starts with the target beside the centre. It turns around the centre as the aircraft circles, and slides out and in along the oval, so the ground moves under the crosshair, faster the further the player aims from the centre. `swings` in `scene.js` adds small random turbulence on top. Recoil lifts the sight and pushes it a little to the side, and only the player brings it back. Turbulence and recoil go through `state.jolt` as shares of the picture height, so they feel the same at every zoom.

`sway` in `modes.js` is the share of all this that reaches the sight, and `flight.touch` lowers it on touch screens. Tracking friendlies keeps the sight within a few metres of the escort, or of the `objective` point in a mission without one.

Spread is an angle, so shells land further apart when the range grows. The wind always pushes the aircraft, and `windGrip` decides how much it pushes the shells.

## How soldiers think

A squad thinks every fraction of a second and gives an order, and each soldier carries it out in their own way: looks for cover, lies down under fire, shoots in bursts.

| Order | Behaviour |
|---|---|
| `escort` | marches in formation split into point, middle and rear; after contact takes cover and bounds by teams; at the end of its section guards the place or boards the transport |
| `guard` | holds a place, and with `sector` and `inner` defends a direction and falls back to a second line |
| `ambush` | lies hidden by the road and opens fire together |
| `advance` | walks around its place until its trigger, then approaches in a wedge, straight ahead or along a road, then assaults |
| `assault` | bounds under covering fire and moves around the flank |
| `withdraw` | retreats by teams after heavy losses or heavy fire, sometimes regroups and returns |
| `scattered` | a broken squad that has fled: out of the fight unless the escort or the objective is near |

Fire suppresses: the closer the shells land, the worse a person shoots and the longer they stay down. Friendlies can be wounded. A comrade then treats them, and with the enemy in sight drags them behind cover first. Houses block fire and sight, so escorts and defenders react only to enemies they can see. When everyone is wounded, they treat themselves, but slower, and slower still under fire.

A squad that waits for its trigger wakes sooner when a shell lands nearby or the escort fights close by.

Waves do not have to stand on the map from the first second. A squad with `arrival` waits inside a truck or a building and cannot be seen or hit there, but it dies with its hiding place. Friendly squads can arrive too: they take up a guard where their road passes nearest to the objective, near it, or where they meet the enemy. While no enemy is active, the clock for `time` triggers runs faster (`rush`), so a player who clears the field early does not wait for the next wave.

People avoid obstacles with `solid: true`, tree trunks and rocks, and only obstacles without `low` block fire and sight. A bridge span becomes an obstacle only once destroyed, and a collapsed house stops being one for people. Pickups avoid rubble too. The rubble of a toppled building stays solid and gives cover, and its dust blocks fire and sight like a house until it settles.

A heavy shell or an exploding vehicle close by can tear limbs off a soldier or cut them in half: each joint of the body has its own chance (`tears` in `src/config/people.js`) that fades to zero at the share `tearing` of the blast radius. It never happens to civilians or from small shells and bullets.

## How vehicles drive

- **A convoy** stays with its escort, backs off on contact and drives around wrecks. The rubble of a toppled building with no way around stops the whole column, and its people go on by foot.
- **An escaping truck** follows its road to the end. It waits behind a truck ahead of it on the same road. A fresh wreck stops it for `convoy.clearing` seconds, then it drives around. A destroyed bridge or a road buried in rubble stops it for good.
- **A truck with a squad** follows its road, drives around wrecks and parked trucks, and lets the squad out near the enemy, near the objective or where its road passes nearest to it, or when there is no way around, a bridge is destroyed or rubble lies across the road.
- **On a road** a vehicle turns like one with front wheels (`tactics.steering`): it moves where it points, turns more tightly when slow and picks a free side of the road before it reaches a wreck.
- **An armed pickup** steers by the same rules off the road: it looks for an open course around buildings, parked vehicles and wrecks, gives a burning wreck more room than a burnt-out one, slows down for a sharp turn and turns back out of a dead end.
- **The evacuation ferry or truck** waits at its `gangway` until `departs`, and with `wait` a little longer for those still on their way, who run for it at the last moment, then follows its own `course`. When its `detour` is due, it goes to the turning, backwards if it has passed it, and takes the other way. The ferry stops in front of whatever closes its route: a span that is not up or another ship.
- **A freighter** sails along its `waterway` to the end and stays there. Sunk it lies on the bottom.
- **In a flood** people on low ground run for the nearest high ground or up into a tall house, and nobody goes back into it. Whoever is `sheltered` but has a `perch`, on a roof (`loft`) or in a lifeboat, is drawn and can be hit. Vehicles stop in front of a road under water. A high yard, such as the crest of a dam, counts as ground (`slabAt` in `terrain.js`), and nobody steps off a cliff (`isCliff`).
- **Rubble** of a toppled building is ground too (`layRubble` and `heightAt` in `terrain.js`), but only for people: boats and vehicles still meet it as a wall.
- **At a lift bridge** every vehicle on land waits until the span is down, and people stop at the edge. A span that is down counts as ground (`spanAt` in `terrain.js`), so everything else needs no rule for it.
- **On ice** people who meet a hole follow its edge to the side where the way opens sooner (`aroundWater` in `movement.js`), and a truck stops in front of it. Nothing here runs on a map without `ice`.
- **A pickup or motorboat** heads for the nearest target, even across the whole map, and changes position within firing range every few seconds. A pickup that finds no free place to fire from drives at the target. One with a `road` field stays on that road until the target is in range or the road leads no nearer to it, and the further it had to leave the road, the more directly it goes back. A motorboat with a `waterway` does the same along that line and waits in front of whatever closes it. A badly damaged motorboat goes back to where it started and then counts as one that has fled.

## The camera image

The scene is drawn into an image of its own where red means temperature, green brightness and blue smoke density. On high quality alpha adds the smoke's own light: 1 means none. A separate shader turns the image into infrared or night TV with noise and glow. Both cameras therefore see the same data but show different parts of it.

High quality first shrinks the image into a second one, `lens`, whose ever smaller copies are blurred. From them the shader spreads the glow around hot and bright places, as a real lens does, and brings out faint contrast in infrared. The moon casts shadows only on night TV, so the shadow map is redrawn only while that camera is on.

## Performance

- Objects of one kind are drawn together (InstancedMesh).
- Craters are computed by the shader from the moment of impact, so they cool without any work for the processor. Small and large ones have separate pools, so that a 25 mm burst does not erase 105 mm craters.
- The ice is one texture for the whole map, so sixty holes cost as much as one. It is sent again only when the ice changes.
- The terrain is split into tiles, plants and buildings into sectors, and only those in the frame are drawn.
- Every model has two levels of detail, chosen for all its copies at once by their size under the sight.
- The browser compiles the physics when it is first used, so loading rehearses one fallen body and the first hit does not freeze the picture.
- The game draws one frame in 9 ms at most, so a 120 Hz screen gets every second one, 60 evenly spaced. Screens up to 100 Hz get them all. More would only heat a phone.
- The time since the last frame is the step of the simulation, and rubble and bodies always move in steps of 1/60 s. So a fight goes the same way at 20 frames a second as at 144. With fewer than 20 the game slows down instead of skipping.
- Quality only changes the looks. The map layout, the rules of combat and the number of people are the same on both levels. Low is meant for phones and slower computers. High adds lines, smooth edges, shadows, surface detail, tyre tracks and richer fire and smoke.

## Looking inside from the console

In the development version `window.game` gives access to the state and the battle, and `game.simulate(1 / 30)` moves the mission by one frame. This is a quick way to check how a mission unfolds without playing it. The production version does not have it.
