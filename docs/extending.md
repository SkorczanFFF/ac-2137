# Extending the game

Run `npm run check` after every change to the data. It lists, in Polish, what is missing and in which file.

## A new mission and map in the editor

1. Run `npm run dev` and open http://localhost:5173/editor.html. The menu also leads there once no mission of the campaign is locked, so always with `/?unlocked`.
2. "New" in the "File" menu creates an empty map with a road, "New contract" starts a [contract](#a-contract) on a map you pick, and "Duplicate" copies the open mission with its map; a copy of a contract stays on the same map.
3. The layers on the left are the steps to follow: map, terrain, roads, objects, plants, units, mission.
4. The mission layer starts with "Name and briefing": the name, place and briefing in Polish and English, and the place in the menu. In a radio message pick a text that exists, or press "Write your own text" and fill in both languages.
5. "Play" opens the mission in the same tab without saving it to the project. "Editor" in the pause and on the result screen leads back to it.
6. "Save to project", which only the development server has, writes everything the menu needs, and the mission is there at once: `src/maps/<map>.json` and `src/missions/<name>.json`, named under "File names" in the map layer, the texts in `src/locales` and the place in `src/config/order.json`. Files without a change stay as they are. Players keep their missions as files on their own disk ("Export file" and "Import file"). It asks before it replaces a file that you did not open or that has changed since. When the map has changed and other missions or contracts use it, they are checked too: if one of them would get errors, nothing is saved and the list says what and where. Correct the map, or give it a new file name to keep the old one for them.

Roads, tracks and waterways are drawn point by point, fields, yards and lakes corner by corner. A corner placed or dragged close to a corner of the water, a yard or a lake lands exactly on it, so a quay follows the shore and a lake the dam. The ring in the middle moves the whole outline. A road of the escort, a track with a train and a waterway with a boat cannot be removed, and a new name goes into the mission too. In the map step the moon stands over the mission area as in the sky seen from its middle: above the head in the middle, low at the edge.

The editor sets every field of a map and a mission.

A yard or a road lies on the ground until it gets "its own" height. The `heights` of a road are flags in the roads step: "Add a height on the road" puts one where you click, at the height the ground or the yard has there, and a flag can be dragged up to the next one. A new lake is water; under "Inside" it becomes dry ground for a flood. The line under the map shows the height of the ground at the pointer, and "How to build a dam" in the terrain step lists the order of the work.

Metres of a road, a track or a `voyage` follow when its points move. A ferry gets its route as soon as it is placed, unless another vehicle already takes people away.

Groups, vehicles and `trains` are set in the units step, and `losses` and `lifts` in the mission step. A train needs tracks on the map, and a lift needs a mark with the span in it. A friendly vehicle is placed in the convoy; its field "Place" puts it on the map, where it can stand or take people away. Whatever is a point or a metre can also be dragged on the map once the unit is selected. A ship that takes people away can have a `waterway` as well: its route then starts at the end of that line, and the form asks when it sets out.

[Ice](#ice) is drawn in the terrain step, once the map has a sea. With ice on the map a boat or a ship has the field for `cuts`, and the mission step has "Break up the ice" for `breaks`: point at the line from its start to its end. The band on the map is the ice that opens and the arrows show which way. The ring at its side moves the whole line, and the dot at the other side sets the width. "Snow clothes" of a group is `white`.

Triggers, places and stages:

- A trigger starts with one condition. "And at the same time" adds the next one, and "none" removes one. A condition that cannot be met yet is grey: `broken` and `whole` need ice, `burnt` and `ablaze` grain that burns, `raised` and `lowered` a lift bridge, `flooded` a flood, `halted` and `short` an enemy train, `route` an escort, `voyage` a transport, `crossable` a transport or a `haven`, `stage` a stage. A condition about a place takes the nearest one, or asks for a new one on the map. The metres of the selected item are a flag that can be dragged.
- "Marked places" in the mission step are the `marks`. A new name follows wherever the old one was used. The form lists what uses the place, and so does the warning before it is deleted. The `haven` is chosen below the list, and in a stage where people go home on foot.
- "Stages" in the mission step is the list of `stages` in their order, with the start and the changes of each. "Add another way" turns a stage into a branch, and a branch with one way left becomes a plain stage again. The form of a stage also lists everything that waits for it.

A new kind of outline, a list of `{ "points": [...] }` in the map as `fields` and `yards` are, or named ones as `lakes`, needs these lines to appear in the editor with its drawing, moving, copying, removing, undo and names:

1. One entry in `outlines` in `src/editor/outlines.js`: `count` and `points` from `limits.js`, the colour of its outline (`tint`), `values`, the fields of its form, and `start`, the values of a new one besides its points. `onWater` keeps the button grey until the map has a sea. With `name` the outlines are named, `lake1`, `lake2` and so on.
2. Its name under `newOutline`, `outlines` and `outlineRow` in `src/locales/editor.pl.json` and `editor.en.json`.
3. For a value that no outline has yet, its field in `outlineValues` in `src/editor/forms.js`. `crop`, `turn`, `height`, `level`, `depth` and `holds` are there.

A form shows only the fields that make sense for the kind, order or goal picked in it. Another pick removes the rest, and only undo brings them back: a form never remembers old settings, because the names in them may have changed. How to add a field is [below](#a-new-field-in-the-editor).

### Texts

They are under `mission.<name>` in `src/locales/pl.json` and `en.json`, and a radio message is a key that starts with `radio` in both. The editor names a new message after the mission, for example `radioTestRidgeLine1`, and changes only such keys: `radio` or `lost`, the name of the mission without hyphens and a capital letter. All other messages may be used by the code or by other missions, so there it writes a new one. `texts` in `src/config/limits.js` gives the longest name, place, briefing and message, and `<` is not allowed. The draft, "Play" and "Export file" carry the texts of the mission as `texts`: `pl`, `en` and `lines`. A message or a mission deleted later leaves its texts in the files.

### Order in the menu

| List in `src/config/order.json` | What |
|---|---|
| `campaign` | the eight missions that unlock the editor |
| `later` | missions below the editor. Each one unlocks after the one before it and never delays the editor. A mission on no list stands at the end |
| `free` | contracts without a goal (free fire) |
| `contracts` | contracts with a goal |

"Place in the menu" moves a mission or contract within its own list. A new one goes to the end of `later`, `free` or `contracts`. To take a mission into the campaign, or to delete one, edit the list by hand.

## Map fields

| Field | Meaning |
|---|---|
| `size`, `area` | side of the map and the radius in which the player can aim (m) |
| `seed`, `relief` | random seed and height of the mountains |
| `climate` | temperatures of the `ground`, `road` and `water` in °C, the `contrast` of the ground, by how many degrees the walls are colder (`shade`) and the `window` that infrared shows; for night TV the brightness (`albedo`) of `land`, `road` and `water`, and the `light`: `moon`, the direction it shines `from`, `sky`, its own `window` and optionally `lit`, the share of lit windows, from 0 (when missing) to 1; `weather` is optional, see [below](#weather) |
| `roads` | roads: width and points, optionally `lamps`, and for city streets `surface` and `tram` (below); a road that joins another ends on its axis, because the menu thumbnail shows every gap, and the check reports one that stops just short; a road leaving the map ends outside the terrain, that is further than `size / 2`, because the player sees much further than they aim |
| `squares` | optional round squares: the middle, `radius`, and optionally the radius of the `island` in the middle and `lamps` |
| `rails` | optional railway tracks: a name and points each, with their own limit; where tracks cross or meet, each keeps its own line, and a track that leaves another begins on it and in its direction, so that the rails part as at a turnout |
| `waterways` | optional lines on the water that boats and ships follow: a name and points each, as `rails`; the whole line has to lie on the water or on ground of a lake without a `depth`, which a flood covers first |
| `stamps` | hills and flat areas of fixed height |
| `sea` | depth (`depth`), height of the land above the water (`shore`) and the outline of the sea (`points`), or `null`; `ponds` is an optional list of further outlines at the same level, such as a pond or the part of a river behind a bridge |
| `fields` | optional farmland: the `crop`, the direction of the rows and the outline of each field, see [below](#fields) |
| `yards` | optional paved yards and quays, 400 ha in total at most: the direction of the slabs and the outline of each, see [below](#yards-and-quays) |
| `lakes` | optional water at its own level, and ground that a flood can cover, see [below](#lakes-high-roads-and-dams) |
| `ice` | optional ice on the water: the outline of each sheet and optionally how many seconds it `holds` a standing vehicle, see [below](#ice) |
| `vegetation` | layers of plants: the `model`, its `density` per hectare and the distance from the middle of a road (`clear`), on the whole map, in a strip along the roads (`near`) or in a circle (`zone`); new layers and roads go to the end of their lists, because their place there decides where plants grow |
| `objects` | buildings and other models: position and rotation, and optionally `scars` from earlier fighting and `lit`, the share of its windows that shine, from 0 to 1, in place of the `lit` of the climate |

People and vehicles keep 6 m (`bank` in `src/world/polygon.js`) away from an outline, and the check reports a group, vehicle or `gangway` placed closer. They stand on the ground, not on a model. A bridge is therefore a strip of land between two outlines, hidden by its spans:

- An 8 m road needs a strip 22 m wide and a `bridge` every 10 m, as in Crossing.
- A 26 m avenue needs a strip 44 m wide, a `depth` of 10 m, a `shore` of 2 m and a `wideBridge` every 12 m, from 5 m before the water to 5 m behind it. A narrower strip lets the ground show through the edges of the road. The `turn` of a span is the direction of the road, `atan2(dx, dz)`.
- A lift bridge is a `liftSpan`, 42 m long and 12 m wide with the road along its z, and a `liftTower` 4.5 m behind each end of it, its front towards the span. Both have y 0 at the road. The span fits between the legs of a tower and can rise 24 m. The pier of a tower goes 9 m down, so the outline of the water runs 6.5 m in front of the middle of the tower, across a strip up to 22 m wide. The water between the two outlines is as long as the span, and a road runs straight across it. The span carries people and vehicles while it is down. Without an entry in `lifts` of the mission, described below, it stays down.

A `crane` runs along its z on rails 10 m apart, with the jib over +z. It topples when destroyed, so leave 30 m for it.

A slab of flats is a row of `flats` or `tower` 13 m apart, each at `x + 13 * cos(turn)`, `z - 13 * sin(turn)` from the last one. Every section stands and collapses on its own. At `turn` 0 the balconies look towards +z and the entrances towards -z.

A building with a `frame` in its [`strength`](#strength-of-a-building) can start the mission damaged:

```json
{ "model": "highrise", "x": -4, "z": 90, "turn": 0, "scars": { "side": 1.57, "rooms": 14 } }
```

`rooms` is how many rooms are already open and `side` the direction they face, measured like `turn`: 0 is +z, 1.57 is +x. They lie between the second and the fourth storey, the rooms around them are weaker, and the building is always left standing. It falls more easily towards that side. Fourteen rooms halve the number of shells a `highrise` takes. An `elevator` is one part and falls as a whole, up to 58 m beyond its wall; with sixteen rooms it takes about 8 good hits of 105 mm.

A closed quarter of prewar tenements is a ring of `rowhouse` and `gablehouse`, 13 m apart or a little less on a bend, where each house stands a few centimetres lower or higher than the next, so their walls can overlap without flickering, with a `cornerhouse` in each corner, 12.5 m from the next section. The front of a section looks towards +z at `turn` 0, the two fronts of a corner towards +z and +x. With `n` sections along x and `m` along z, the rows and corners lie `6.5 * n + 6` and `6.5 * m + 6` from the middle of the yard.

A city gate is a `gate` with a `gateTower` 7 m to each side. People walk through the passage, 5.4 m wide, so only a path of up to 5 m fits under it. A destroyed `gate` blocks the way like a bridge span, and an `evacuation` mission counts it as one.

A fort is rows of `casemate` 13 m apart with their front to the yard. Where two rows meet and the direction changes by the angle `a`, the last segment of each row lies `6.5 - 6 * tan(a / 2)` from the point where their middle lines cross, so that the outer wall closes. The moat is two ponds 26 m wide with a strip of land 16 m wide between them. A `caponier` in the middle of the strip, its front away from the fort, hides the strip and closes it. Once it is down people walk over its rubble, but no vehicles. The way in for vehicles is a `fortGate` in a row of casemates, its middle 12.4 m from the middle of the next segment on each side. Its passage is 5.8 m wide, and once destroyed it blocks the way like a bridge span.

A `roadViaduct` carries a road up to 14 m wide over another one. Vehicles use only the lower road, because they stand on the ground. The `turn` of the viaduct is the direction of the upper road, and an `abutment` stands 36 m from its middle on each side, turned away from it: a solid embankment with a ramp that nothing destroys. The lower road passes between them through a gap of 20 m. The fallen viaduct closes this gap, and the way around leads past the ends of the ramps, 62 m from the middle, so put water, a wood or buildings there. All this needs flat ground.

Garages are rows of `garage` 13 m apart, with doors on both sides.

An `iceRidge` is 13 m of pushed-up ice, and a few of them 11 m apart make one long ridge. People walk around it and shoot over it. A `ferry` under `objects` on ice is a ship frozen in, and people near it hide inside when an enemy comes. A `cutter` is an old fishing boat for a slipway or a quay, 17 m long along its z, and a squad with the `arrival` `building` can come out of it.

### Fields

```json
"fields": [{ "crop": "grain", "turn": 1.9, "points": [[-20, -540], [200, -590], [160, -430], [10, -410]] }]
```

A field lies on the ground, under the roads. Its rows run in the direction `turn`, measured like the `turn` of a bridge span, and along the outline for the last 12 m, where machines turn round. No plants grow in it, so a field next to a route takes away the cover that rocks and trees give there. Leave a verge of about 3 m between a field and a road.

`crop` is one of `crops` in `src/config/ground.js`, where a new one is one more entry:

| Field | Meaning |
|---|---|
| `shade` | brightness compared with the land around |
| `warmth` | difference of temperature from the land, multiplied by the `contrast` of the map |
| `pass`, `streaks` | width of one pass of the machine in metres, and how much the passes differ |
| `tracks` | distance between the wheel tracks left in a growing crop, or 0 for none |
| `burns` | optional, `true` for a dry crop that catches fire, only `ripe` so far |

Any explosion with a blast of at least 5 m, so a 40 or 105 mm shell but not 25 mm, sets a crop with `burns` on fire. The fire runs with the wind at about 2 m/s, creeps to the sides and against it, and stops at roads, tracks, water, the edge of the field and burnt ground. People in its way run to burnt ground or the nearest edge, attackers break off, and nobody walks into it. Whoever it catches dies, and vehicles burn out. Sparks fly with the wind, so a building starts to burn when a wide front comes at it from the windward side, but not from a fire the wind blows away from it. A strip burnt in time stops the front in front of it. The numbers are in `src/config/wildfire.js`. How a mission uses the fire is described [below](#burning-grain).

A map can have 60 fields of up to 24 points, 400 ha in total.

### Yards and quays

```json
"yards": [{ "turn": 0.48, "points": [[-36, -128], [-9, -143], [46, -184], [36.7, -198.2], [-18, -157], [-44, -143]] }]
```

A yard is a flat slab of concrete with a kerb: a container yard, a quay or a pier. The ground under it becomes level, no plants grow on it, and a road may end on it. It covers dirt roads and leaves tracks and city streets in sight. `turn` is the direction of its slabs, as for the rows of a field.

For a quay, take the points of the shore from `sea`. The slab then ends in a wall straight at the water and hides the soft bank. A point may lie up to 1 m (`quay` in `src/config/limits.js`) beyond the shore. People and vehicles keep away from the water as on any other shore. A map can have 20 yards of up to 24 points.

### Weather

```json
"climate": {
  "weather": { "kind": "storm", "strength": 0.9, "gusts": 1.2, "lightning": 11 }
}
```

A map without `weather` has a clear sky and pays nothing for it. The weather is drawn over the picture of both cameras: a veil that drifts over the ground, and drops or flakes in front of the lens.

| Field | Meaning |
|---|---|
| `kind` | `rain`, `blizzard`, `storm` or `fog`, one entry of `weathers` in `src/config/weather.js` each |
| `strength` | how thick it is, from 0.1 to 1: a blizzard at 0.3 hides nobody, at 1 it hides nearly everything |
| `gusts` | optional, how uneven it is and how hard it drives, from 0 to 2; 1 without it, and 0 is an even veil with drops that fall straight |
| `lightning` | optional, the average number of seconds between two flashes, at least 3; thunder follows 2 to 9 seconds later. Who asked the system for less motion sees one soft brightening instead of flashes (`lessMotion` in `src/core/device.js`) |
| `squall` | optional, turns the weather into a band that crosses the map, see below |
| `snowRoofs` | optional, `true` puts snow on the roofs of all buildings; they are then as cold as the ground in infrared |

Weather changes neither the ground nor the temperatures, so set the rest of the climate to match: `land` around 0.7 for snow, a darker `road` and a smaller `contrast` for rain. In a blizzard of strength 1, and in the middle of any squall as strong, everybody hits half as often (`blindness` in `src/config/weather.js`), friend and foe alike. Other weather only makes them harder to see.

```json
"weather": { "kind": "blizzard", "strength": 1, "squall": { "turn": 0.6, "width": 300, "speed": 6, "passes": [120, 320, 520] } }
```

The band of a `squall` is `width` metres wide and moves at `speed` metres a second towards `turn`, measured like the `turn` of a building. Each number in `passes` is the second in which its middle crosses the middle of the map. The seconds run on the clock of the triggers `time` and `after`, so a warning on the radio 20 seconds before the band can be `"when": { "time": 75 }`: this band reaches the middle at 95 and leaves it at 145. Leave a pause between two passes longer than the band is wide. Outside the band the sky is clear.

In the editor the weather is set under "Weather" in the map step. A squall is drawn as a band where it crosses the middle, with an arrow to drag for its `turn`. The view of the editor shows only the snow on the roofs, the rest is seen in the game. A kind with the sound of `rain` in `src/config/weather.js` gets the field for `lightning`, any other the one for `snowRoofs`; the check allows both everywhere. A new kind needs its name in `weatherKind` in both editor files.

A stage can change the weather, see [Stages](#stages). `snowRoofs` stays with the map.

### Lakes, high roads and dams

```json
"lakes": {
  "reservoir": { "level": 40, "depth": 26, "points": [[-178, -153], [178, -153], [300, -470], [-300, -540]] },
  "left-bank": { "level": 1.5, "points": [[-34, -140], [-290, 0], [-390, 740], [-34, 740]] }
},
"roads": { "crest": { "width": 7, "heights": [[200, 46], [370, 42.5], [780, 42.5], [1200, 3]], "points": [[-560, -60], [-200, -145], [-100, -145], [100, -145], [200, -145], [260, 0], [150, 340]] } },
"yards": [{ "turn": 1.57, "height": 42.5, "points": [[-178, -153], [178, -153], [173, -137], [-173, -137]] }]
```

A lake with a `depth` is water at its `level`: the ground inside is dug out, the shore outside rises or is cut to the level, and boats, ships, a `waterways` line and shells treat it like the sea. A lake without a `depth` stays dry ground until one of the `floods` of the mission fills it. Give it a `level` a little below the ground. A map can have 8 lakes.

`heights` of a road are pairs of a metre and a height, straight between them and level before the first and after the last. The ground follows the road, filled or cut beside it, and the steepest slope is 25% (`grade` in `src/config/limits.js`). A road without `heights` lies on the ground as before. A narrow road with one height, such as `[[0, 7]]`, is a dyke that keeps a flood on its side. The metres do not follow when the points of the road are changed by hand in the file; in the editor they do.

A yard with a `height` is a slab at that height with a steep drop around it. People and vehicles do not step over ground steeper than `slopes.climb` in `src/config/ground.js`, so they stay on it. A road that crosses it needs the same height there.

A dam is the three together: the yard is its crest, the outline of the lake runs along one side of the yard, and `damWall` segments, 20.6 m wide with y 0 at the crest, stand every 20 m along its middle. A road with `heights` leads over the crest and down; keep it level with the yard where it crosses the edge of the yard, because people and trucks climb at most 0.6 m there. A second, short road with `lamps` along the crest lights only that part.

A `spillway` stands on the same point and `turn` as one `damWall`: steps down its lower side, which its `z` faces. A `logjam` lies at the foot of the steps, 43 m from the middle of the dam. Two shells of 105 mm break it and nothing smaller does, so a mark over it can start a flood with `fallen`. A `lockhouse` needs room beside the road, so widen the yard there and lead the outline of the lake around it. The `powerhouse`, 50 m long, and the `mill`, with its wheel towards -x in the water, stand on the ground below.

### Ice

```json
"ice": [
  { "points": [[-340, -560], [-330, 560], [560, 660], [1300, -700]] },
  { "points": [[40, 40], [560, 0], [560, 30], [40, 72]], "holds": 8 }
]
```

Ice lies on the `sea` and its `ponds`. Only the part of an outline that covers water freezes, so one outline may run over islands, piers and the edge of the map. It holds fast to every shore it touches. People and land vehicles use it like land, roads run across it, and models and units may stand on it, except fields, yards, squares and buildings with a `frame`. No plants grow on it. Boats and ships stop at it. A ship that starts on it is frozen in, and so is one placed under `objects`.

- **A hole**: a shell of 105 mm, or any blast of at least `breaks.blast` m (`src/config/ice.js`), leaves a hole that stays to the end, about 14 m wide for 105 mm. Smaller guns only mark the ice. A hole is open water for every rule. People go round it, as far as 150 m to the side, and a truck stops in front of it.
- **Weight**: a land vehicle that stands on ice, wrecks included, breaks through after `holds` seconds, 20 when the outline does not say. The ice cracks and darkens from a third of that time, soldiers near it step back and a truck lets its squad out. Where outlines overlap, the smallest `holds` counts. Use it for a thinner strip, such as the old track of a ship: the smaller the number, the darker the strip.
- **No way left**: when holes cut off so many people that too few can still reach the end of the escort or the transport, the mission is lost (`lostIce`). So it is when a hole lies on the rest of the route of a transport on wheels and of its `detour`.

A map can have 12 outlines, `holds` is from 3 to 20. `breaks` and `cuts` of a mission, described [below](#breaking-ice), open the ice by plan.

### City streets

```json
"roads": { "avenue": { "width": 26, "surface": "asphalt", "tram": true, "lamps": true, "points": [[-60, -150], [5, -45], [62, 50]] } },
"squares": [{ "x": -60, "z": -150, "radius": 34, "island": 11, "lamps": true }]
```

A road without `surface` is dirt with wheel ruts, and one wider than `widestDirt` in `src/config/scene.js`, such as a runway, is concrete slabs. A place that is not a strip, or that reaches the water, is a [yard](#yards-and-quays). Traffic only goes from the first point of a road to the last, so for enemies who come the other way add the same points in reverse as a road with `"hidden": true`, which is not drawn. A road with `"surface": "asphalt"` gets lanes, kerbs and a pavement 3 m wide on each side. `tram` puts two pairs of rails in the middle, 7.4 m wide in all, and `lamps` puts up lamp posts, each over its pool of light, also on a dirt road or over a yard. People and vehicles pass through the posts, but an explosion knocks over those as near as a tree it would fell, and their pools of light go out. Where streets meet, their kerbs join in a curve, the markings stop, tram tracks run on and zebra crossings appear, except across a street much wider than the one that joins it. A street that reaches no other street, such as one that turns into a dirt road, is cut straight at its end. Streets that meet in a square end in its middle, and any number of them can meet there.

Buildings have to stand further from the middle of a street than half its width and the pavement. The same goes for `clear` of the plants, which is also measured from the middle. Nothing grows on a road that is wider than that.

Windows belong to the building, not to the map: a model with a [`windows`](#windows-of-a-model) field has them on every map, on every wall wide and high enough for one. The map only says how many of them shine (`light.lit`, none when missing). Their rows are one storey (`rooms.storey` in `src/config/destruction.js`) apart and start at the bottom of the wall, so begin a wall at a multiple of it, or a hole in the wall shows floors across the windows. A house that people live in can stand out with its own `lit`, for example `1` on a map whose `light.lit` is 0.01. A building opened by a shell goes back to the share of the map. Lamps and windows shine as brightly as `lights` in `src/core/state.js` says: 1 is full light, 0 a blackout. Fires do not depend on it.

## Mission fields

| Field | Meaning |
|---|---|
| `map` | name of the map |
| `goal` | goal type and its numbers |
| `victims` | number of civilians and friendlies killed by the player that ends the mission |
| `escort` | the `road` of the escort, its section `from` and `to` in metres, its `pace` in metres per second, the `kind` of people and the `teams`: `name`, `count`, and how far `ahead` of the convoy and to its side (`lateral`) each walks; with `needed`, the mission is lost when fewer of that team are alive, for people nobody can replace |
| `objective` | the point of the goal when there is no escort |
| `wind` | optional wind in metres per second along x and z, as in `[6, 1.5]`; without it each game has a random one of 3 to 8 m/s |
| `groups` | groups of people: `kind`, `count`, the place `at` and its `radius`, the trigger `when` and the `order`: `guard`, `ambush` or `advance`, and when missing `ambush` with a trigger and `guard` without one; `road` is the road of an attack, `until` the metre to which it keeps to that road, `sector` and `inner` are the direction of defence and the second line, `retreat` is a trigger at which the squad falls back to `inner` even when nobody forces it to, `ride` puts the group in a wagon of a train, `white` gives soldiers snow clothes: night TV hardly shows them on snow, infrared does |
| `vehicles` | the `kind` of vehicles in the convoy (`offset`) or on the map (`at`, `turn`, and the trigger `when`), there with a road (`road`), a transport route (`voyage`) or, on the water, a line of the map (`waterway`); a ship with `cuts` breaks the [ice](#ice) |
| `radio` | messages: the trigger `when` and the text `say`, a key that starts with `radio` |
| `trains` | optional trains on the tracks, described below |
| `losses` | optional: what loses the mission at once, described below |
| `lifts` | optional spans of lift bridges that go up, described below |
| `floods` | optional water that covers a lake without a `depth`, described below |
| `breaks` | optional ice that breaks up by plan, see [below](#breaking-ice) |
| `grain` | optional: how many percent of the crop that burns must survive, see [below](#burning-grain) |
| `fires` | optional fires in such a crop that start by plan, see [below](#burning-grain) |
| `haven` | optional: the mark where people who go home on foot are safe, see `rescue` below |
| `marks` | named circles for the conditions that ask about a place: `{ "north-gate": { "at": [-84, -32], "radius": 8 } }` |
| `stages` | what comes after the first goal, see "Stages" |

Goal types (`goal.type`):

| Goal | Won when | Numbers |
|---|---|---|
| `escort` | the squad has reached the end of the section, or the enemy is beaten | `squad`, `vehicles`: how many must survive |
| `evacuation` | the transport with civilians has reached the end of its route, or the enemy is beaten | `civilians`, `defenders`, and optionally `squad`: how many of the escort must be aboard |
| `defense` | the time has passed, or the enemy is beaten | `seconds`, `defenders`, `vehicles` |
| `demolition` | every building with a `charge` is destroyed; the wagons of `trains` do not count | `seconds`, `defenders` |
| `rescue` | the squad has reached the end of its section and nobody is still on the way home: the people have walked to the `haven`, or the transport that carries them has reached the end of its route | `civilians`: how many must get home, and with an escort optionally `squad`: how many of it must survive |
| `contract` | what must fall has fallen; only in a [contract](#a-contract) | its own fields |
| `intercept` | no enemy truck and no enemy train without a `stop` is on its way any more | `escaped`: how many escapes lose the mission, and optionally `squad`: how many of the escort must survive |

The enemy is beaten when only the share given by `beaten` in `src/config/tactics.js` is still alive and has not fled, including those who have not arrived yet.

In an `intercept` mission the escaping vehicles are `hauler`. Each one starts at its `when` and follows its `road` to the end, so the roads have to end outside `area`. `prison` vehicles drive the same way but carry prisoners: they do not count towards the goal, and one destroyed by the player is a victim. The goal leaves out trucks and trains whose `when` names a `stage` that has not begun, so each branch can have its own column. Give that stage a `goal`, because they are counted when a goal begins.

In an `evacuation` mission the transport is the only vehicle with a `voyage`: a ferry, a tug or a truck, or a train with one, described below. People board at its `gangway`, and it follows the points of its `course` from `at`. A destroyed bridge span cuts off the civilians who have not crossed it yet. If that leaves too few people for `civilians`, the mission is lost at once. So is any mission when a destroyed span lies on the rest of the section the escort still has to walk, or on the rest of the transport's route and of its `detour`; past the metre `until` the `detour` no longer counts. Losing the transport loses the mission at once, also in a stage before the evacuation. The transport leaves at `departs`, a second of the mission or a trigger such as `{ "stage": "leave" }`. With `wait` it stays up to that many seconds longer, until every civilian whose `when` has been met and a squad that `boards` is in. In the last `ferry.lastCall` seconds of that time (`src/config/tactics.js`) they all run for it, even under fire.

Whatever else must not happen goes to `losses`. A gate on the only way out must not fall even when the transport has a `detour` further on:

```json
"losses": [{ "when": { "fallen": "gate" }, "until": { "voyage": 85 }, "say": "lostGate" }]
```

`until` is optional: a trigger after which the loss no longer counts, here once the truck is through the gate.

`when` is a trigger like any other, and `say` the text of the result, a key that starts with `lost` in both `src/locales/pl.json` and `en.json`. A loss counts in every stage; add a `stage` to its `when` to start later.

A ship with a `voyage` and a `waterway` first comes for the people: at its `when` it sails along the line to its end, and only there people board and the `course` begins. The metres of the `voyage` count from there too, and `departs` counts at the earliest from its arrival, so with `"departs": { "stage": "tug" }` it waits for the people as long as `wait` says:

```json
{ "kind": "tug", "at": [-227.5, 100], "waterway": "channel", "when": { "stage": "tug" }, "cuts": 10, "voyage": { "departs": { "stage": "tug" }, "wait": 45, "gangway": [102, 74], "course": [[114, 91], [119, 104], [-10, 72], [-224, 114]] } }
```

People can also go home on foot. `haven` of the mission names the mark where they are safe, and a stage with `"transport": "foot"` sends them there. Their `when` is the same as for a transport, so one group can wait for either way. A goal of the type `rescue` counts both, and those a [lifeboat](#a-flooded-city) brings.

A `voyage` can have a `detour`, so that a closed road does not lose the mission:

```json
"detour": { "when": { "leaning": "tower" }, "from": 459, "until": 543, "course": [[-103, 125], [-84, 45], [-72, -27]] }
```

When `when` is met before the transport has passed metre `until` of its route, it goes to metre `from`, backwards if it has to, and takes this `course` to its end instead. Put `until` so far before the danger that a transport already past it gets away in time.

A group that advances (`"order": "advance"`) can have an `arrival`:

| `arrival` | How the squad arrives |
|---|---|
| `truck` | by a truck that starts at `at` and follows `road`, which has to run towards the target, at most to its metre nearest to the target; `transports` in `src/config/vehicles.js` picks the truck by side. It lets the squad out near the target or its enemies. With `stop`, a metre of the road, it does so only there, for a target that moves on, such as a ship |
| `building` | out of the shelter nearest to `at` |

A squad that advances leaves its road once a foe is near and attacks straight ahead, so water or a wall can stop it. Where the only way leads over a causeway or through a gate, give it `"until"`: up to that metre of its `road` it walks in file and does not turn aside, and only then attacks.

Start trucks, pickups and later squads on foot at least 150 m outside `area`, so that the player cannot shoot or wake them while they wait, and keep trucks on one road 45 m apart, the first to leave in front. The column of an `intercept` mission may start closer. Leave the first wave on the map, so that there is something to do at once.

Give enemies who wait a place that explains them: a roadblock, a camp, a fuel station, or a yard next to a column on the road. An ambush is the exception. It stays between trees and rocks or in ruins that were there anyway, because a new camp gives it away. Three rules for such places:

- Everything stands at least 7.5 m from the middle of the road, because trucks only follow the road and do not avoid objects. Pickups leave the road, so neighbouring barriers on their way need 10 m between their middles.
- Of the vehicle models only `car`, `hatchback`, `jeep`, `taxi`, `tractor`, `garbageTruck`, `parkedLocomotive`, `tram` and `helicopter` are scenery, and they are cold in infrared except for the engine of the `helicopter` wreck. The others are units, so as objects they would mislead the player.
- `station`, `tank`, `tankWagon`, `drums` and, more weakly, `crates` explode. Civilians, friendlies and the roads they use have to lie a few metres outside their `blast`, unless that danger is the point of the mission, as in Industrial Zone. A `demolition` mission counts each of them as a target.

Posts of friendly squads with their radius, friendly vehicles and the section walked by the whole escort have to lie at least 140 m (`contactRange` in `src/config/tactics.js`) inside `area`. Otherwise the enemy could attack them from a place where the player cannot aim, and the check reports it. It leaves out the evacuation transport.

A boat on a river or in a port needs a `waterway`, or it gets stuck behind the first pier:

```json
"waterways": { "channel": [[620, -60], [300, -80], [-500, 40]] }
{ "kind": "speedboat", "at": [610, -58], "turn": -1.57, "when": { "stage": "port" }, "waterway": "channel" }
```

The first line belongs in the map, the second in `vehicles` of the mission. The boat keeps to the line in both directions, takes its firing places on it and goes back along it when badly damaged. It waits in front of the span of a lift bridge that is not up, rubble, a sunken ship or a ship that stands on the line, and fires from there. Without a `waterway` it looks for its own way over open water.

An enemy `freighter` can close the way of the evacuation ship:

```json
"waterways": { "dock": [[-210, -260], [-210, -40]] }
"marks": { "narrows": { "at": [-210, -40], "radius": 12 } }
{ "kind": "freighter", "at": [-210, -250], "when": { "stage": "run" }, "waterway": "dock" }
"detour": { "when": { "blocked": "narrows" }, "from": 310, "until": 380, "course": [[-250, -120], [-300, -200]] }
```

The freighter starts at the point of the line nearest to `at`, sails to the end of the line at its `when` and stays there, so let the line end across the channel. It has no weapon and does not count for the enemy being beaten. Sunk on the way it lies on the bottom, and where the water is shallower than its height it closes the channel there. `blocked` is met once it stands or lies at the mark.

The evacuation ship stops by itself in front of a ship on its route. A ship that has arrived, is sunk or never sails closes the route for good, one still sailing does not. The evacuation ship then takes its `detour`, so put `until` a little behind the place where it stops: 60 m before the freighter for a `ferry`. A smaller `until` can lose the mission with `lostChannel` while the ship still waits there.

A ship without a `waterway` or a `voyage` lies where `at` puts it: a `freighter` in a dock or a `barge` people live on. A `barge` destroyed by the player is a victim. Keep them off the lines on the water, because they close them.

A `powderBarge` sails like a `freighter` and explodes when sunk, with the `charge` of its entry in `src/config/vehicles.js`; any vehicle can have one. It does not explode by itself at the end of its line. To lose the mission when it comes too near a dam, use `{ "blocked": "near" }` in `losses`, with a mark around the end of the line. A barge sunk inside that mark counts too.

A train is a locomotive with `wagons` behind it:

```json
{ "id": "assault", "side": "hostile", "rail": "european", "at": 420, "stop": 1190, "speed": 12, "when": { "time": 6 }, "wagons": ["boxcar", "tankWagon"] }
```

`id` is a name for `ride`. `at` and `stop` are metres of the track for the front of the locomotive, and `speed` is in metres per second. The train starts at its `when`, or at once without one, and brakes in time for `stop`. Without `stop` it runs to the end of the track, or to the metre `to`, and counts as `escaped`, so either place has to lie out of sight. A `to` smaller than `at` sends the train towards the start of the track, for example out of a siding. It also stops behind another train standing on the same track. A destroyed locomotive brings the whole train to a halt, and a destroyed wagon cuts off itself and everything behind it. With `"brakes": true` a destroyed wagon stops the whole train too. A train in motion kills people in front of it, wrecks vehicles and light objects, and does not count as the player's fire. Trucks and pickups wait for it at the track. A truck also stops before a wagon that stands across its road, and one with troops unloads there, so keep crossings clear.

A group rides in a wagon with `"ride": { "train": "assault", "wagon": 2 }`: the `id` of the train and the wagon counted from 1 behind the locomotive. People get out once the train has set off and stands again and their `when` is met: soldiers with `"order": "advance"` attack, civilians are hostages who then run to the transport. Whoever is in a destroyed wagon dies with it, and hostages killed by the player are victims.

A friendly train evacuates people like a ferry when it has a `voyage` instead of `stop` and `when`:

```json
{ "id": "evacuation", "side": "friendly", "rail": "exit", "at": 520, "speed": 12, "wagons": ["boxcar", "boxcar"], "voyage": { "departs": { "stage": "leave" }, "wait": 30, "gangway": [118, 185] } }
```

The people are safe once it reaches the end of the track, or the metre `to` of its `voyage`. Either place has to lie outside `area`.

A lift bridge goes up when a mission says so:

```json
"marks": { "span": { "at": [300, -80], "radius": 10 }, "tower": { "at": [300, -55], "radius": 8 } },
"lifts": [{ "span": "span", "when": { "stage": "raise" }, "seconds": 100 }]
```

`span` is a mark with the span in it and `seconds` the time of the way up, in seconds of play. At `when` the road closes, and the span starts once nobody is on it, at the latest after `lifts.patience` seconds (`src/config/destruction.js`). It never comes down by itself. When either of its two towers is destroyed it drops, crushes the boats under it and stays down for good, and a span that has not risen yet stays down too. Destroyed towers count for `fallen`, half destroyed ones for `damaged`, so a message can warn the player.

While the span is not down, trucks, pickups and the convoy wait in front of it and people stop at the edge. While it is not all the way up, the ferry stops in front of it. The mission is lost with `lostChannel` as soon as the rest of the ship's route is closed for good, by a span that is down and has lost a tower or by a ship, see above, and no `detour` is left: there is none, the ship is past its `until`, or it is closed as well. Before `until` the ship takes the `detour` by itself.

A flood covers a dry lake of the map:

```json
"floods": [{ "lake": "left-bank", "when": { "fallen": "left-gate" }, "to": 6, "seconds": 70, "from": [-70, -118], "alarm": { "time": 20 } }]
```

At `when` the water starts at the point `from`, or everywhere at once without it, and in `seconds` rises to the height `to`. Everyone on low ground runs for the nearest ground 1 m above it, or [up into a house](#a-flooded-city), except the squad of the escort. With `alarm`, civilians leave earlier, and with `people`, the key of a text that starts with `risk`, the screen counts those the water would still reach. Whoever stands in more than 1.1 m of water drowns and vehicles there are lost, tents and other light things are swept away, and people hiding in a building lower than the water and 4 m more drown too. They all count as killed by the player, so drowned civilians are `victims`. Fires in the water go out. The numbers are `floods` in `src/config/destruction.js`.

`bursts` is a mark: everything standing at it that a shell can break blows up when the flood starts, such as a `damWall` that holds the water back. The blast kills within 12 m, so end the section of an escort further away.

`pours` shows where the water comes from, for example over a `spillway`: a stream `width` metres wide that starts with the flood and runs to the end of the mission through `points`, each `[x, z, height]`, from the top down. It is only a picture.

```json
"pours": { "width": 11.6, "points": [[-88.4, -156.1, 36.7], [-87.7, -151.6, 36.7], [-83.7, -126.2, 3.4], [-82.3, -117.6, 2.7]] }
```

Water deeper than 0.6 m closes a road: vehicles stop in front of it, the transport takes its `detour`, and the mission is lost with `lostFlood` when the rest of the way of the escort or of the transport is under water. Trains take no notice of it. The water never falls.

A lake can have two or more entries: the first one whose `when` is met floods it, and the others no longer count, except one with a higher `to`. That is a second wave: it starts from the level of the first once that has stopped rising. This is how a flood starts when the player opens an outlet or when the time is up, each with its own `seconds`. `alarm`, `people` and `pours` are needed in one of them only. `standing` lets only the first of two outlets work:

```json
"floods": [
  { "lake": "left-bank", "when": { "fallen": "left-jam", "standing": "right-jam" }, "to": 5.2, "seconds": 15, "alarm": { "stage": "choice", "after": 8 }, "people": "riskLeft" },
  { "lake": "left-bank", "when": { "stage": "late" }, "to": 5.2, "seconds": 60 }
]
```

In the editor "Add a flood" stands in the mission step when the map has a lake without a `depth`; it takes a lake that has no flood yet, and then the first one again. `people` has its field once there is an `alarm`. The point `from` can be dragged. "Stream of water" adds `pours`: its points can be dragged, added at a plus and with "Extend the stream", and a selected one has its height. A new point starts 0.3 m above the ground, and one added at a plus halfway between its neighbours.

To lose the mission with the dam, put a mark over it: `"losses": [{ "when": { "fallen": "dam" }, "say": "lostDam" }]`. With `"models": ["damWall", "spillway"]` in the mark only these objects count for `fallen`, `standing`, `leaning` and `damaged`, not the crates and huts on the crest. The editor offers the kinds of objects that stand in the mark.

#### A flooded city

**Upstairs.** People leave for ground 1 m above the water when it is within 100 m or nearer than a safe house. Otherwise they run into the nearest safe house, climb at 1 m per second and wait on its roof, where both sensors show them. A house is safe when it is a shelter with a `frame`, stands whole, does not burn and is at least 4 m higher than the flood. Whoever already hides in a safe house goes up from there, and whoever hides in a lower one runs on. Nobody crosses a river to a house, so an island needs one of its own. People on a roof live as long as the part of the house under them stands. They die from a shell that hits the roof, and when the flood covers it. All three sides follow this rule, but nobody shoots from a roof: enemies there count as beaten, as all enemies in a flood do. The numbers are `floods.roof` in `src/config/destruction.js`.

**Lifeboats.** A boat with `seats` in `src/config/vehicles.js`, such as the `lifeboat` with 8, fetches people from the roofs:

```json
"waterways": { "main": [[95, 207], [60, 130], [62, 50], [-29, -128]] }
"haven": "quay",
"marks": { "quay": { "at": [-32, -153], "radius": 8 }, "street": { "at": [62, 50], "radius": 8 } },
"vehicles": [{ "kind": "lifeboat", "at": [95, 207], "waterway": "main", "when": { "flooded": "street" } }]
```

The first line belongs in the map. From its `when` the boat sails to the nearest house with people on the roof, up to 26 m from its line, takes one aboard every 1.2 seconds, and goes on until it is full or nobody waits. Then it brings them to the end of the line, and they walk to the `haven`, which has to stay dry and lie at most 60 m from there. It takes civilians and friendly soldiers. It lies on dry ground until the water comes and stops where its line is too shallow, so the check refuses a line over a road or a yard that the flood hardly covers. Lead the line along the middle of the streets, because the boat does not go round houses, trees or cars. Boats on one line pass each other and share the houses. Enemies shoot at a lifeboat, and everyone aboard goes down with it. The numbers are `lifeboat` in `src/config/tactics.js`.

People who should count for `rescue` need a `when`, as for any transport, and the `haven` as the way home: no other vehicle or train with a `voyage` before a stage with `"transport": "foot"`. Whoever waits on a roof that no living boat reaches counts as lost for the goal, and so does anyone who walks home and gets no closer for two minutes (`lost` in `src/config/tactics.js`), for example behind the water. An armed boat does not sail over flooded ground, only on the sea or a lake with a `depth`, and the check refuses it a line that does.

Rubble that closes the line for good, between the boat, the people and the landing, cuts them off: they no longer count as people who can still get home. The boat then stays on its side.

**A boat that poses as ours.** A `stolenBoat` is an enemy with our blinking light. It steams along its `waterway` to the end and opens fire there, or at once when it is hit. Until then nobody shoots at it, the danger warning treats it as ours, and it looks like a `lifeboat`. Any vehicle kind can do so with `"poses": true` in `src/config/vehicles.js`. A stage with `signalsOff` lets the player tell it apart.

**A way over rubble.** What a toppled building leaves is ground for people, flat on top and sliding off around it, and still a wall for vehicles and boats. In water it lies at least 2 m above the surface of that moment, so it joins two banks. Water that later rises by less than 2 m does no harm to those already on it. Called people whose straight way home is cut by water look for a dry one by themselves, up to 480 m long. Without one they wait, and set out as soon as it opens. To let the player rely on it, put the building right at the bank with `scars` on the side of the water. Leave a reserve, because a building that breaks at the third storey reaches less far: the granary of 50 m closes a gap of 40 m wherever it breaks. The numbers are `top`, `slope` and `skirt` of `falls` in `src/config/destruction.js` and `detour` in `src/config/tactics.js`.

**The edge.** The water ends along the outline of the lake, and in flat streets that is a straight step. Let the outline follow roads and give those roads `heights` at least 1 m above `to`, so they become dykes: the water ends at their foot in a natural line, and people on foot are safe on them. A road that meets a dyke needs a ramp in its own `heights`, such as `[[0, 4.6], [24, 2]]`. Take the outline to the edge of the map where a river leaves it. When it covers a river, set `level` a little below the river, for example -0.2.

**Bridges.** A bridge at the height of the streets goes under with them: the road is closed like any other under water, and boats pass over it. To keep one above the water, raise its road there, for example `[[346, 2], [364, 4.8], [424, 4.8], [442, 2]]`. The bridge rises with it and stands in the flood like an island. No boat passes under it, so lead the `waterways` around.

The mission can have one such train and one such vehicle. People go to the train first. A stage with `"transport": "vehicle"` sends them to the vehicle instead, and those aboard get off.

The `when` trigger needs all its conditions at once. In an evacuation, `when` on civilians says when they set off for the transport.

| Condition | Met when |
|---|---|
| `"time": 45` | this second of the mission has come, sooner while no enemy is active |
| `"route": 2392` | the escort has reached this metre of the road it is on; it stops at the `to` of its section, so the check reports a metre past it |
| `"voyage": 150` | the evacuation transport has covered this many metres of its route, a detour included |
| `"stage": "hospital"` | this stage has begun, also when a later one is on |
| `"after": 20` | this many seconds have passed since the `stage` named next to it began, on the same clock as `time` |
| `"fallen": "north-gate"` | an object or a wagon of a train at this mark has been destroyed; a building with a `frame` counts once no part of it is higher than half of its storeys |
| `"razed": "middle"` | every building with a `frame` at this mark has been destroyed, where `fallen` needs only one |
| `"standing": "tower"` | nothing at this mark has been destroyed or leans yet |
| `"leaning": "highrise"` | a high building at this mark is about to fall: it leans for 6 to 10 seconds first |
| `"blocked": "avenue"` | the rubble of a toppled building lies in this mark, or an enemy ship without weapons stands or is sunk there; give a road a mark as wide as the road |
| `"crossable": "yard"` | a dry way on foot leads from this mark to the `haven` or the transport, over rubble too. It takes a few seconds to find out after the ground has changed |
| `"damaged": "tower"` | an object at this mark has lost half its strength but still stands; a building with a `frame` as soon as a part of it is gone |
| `"raised": "span"` | the span of a lift bridge at this mark is all the way up |
| `"lowered": "span"` | the span at this mark lies down, as it does from the start; neither this nor `raised` is met while it moves |
| `"flooded": "low-road"` | the middle of this mark is under more than 0.6 m of a flood |
| `"broken": "route"` | the [ice](#ice) has a hole in this mark, whoever made it |
| `"whole": "route"` | the opposite: there is ice and it has no hole in this mark; for a hint that is needed only until the player breaks it |
| `"cleared": "square"` | no active enemy is at this mark; one who still waits for a trigger does not count, so name a `stage` or `route` too |
| `"reached": "landing"` | the opposite: at least one active enemy is at this mark |
| `"halted": "joint"` | an enemy train that has set off stands on this mark |
| `"short": "joint"` | an enemy train that has set off stands before this mark |

## Breaking ice

`breaks` opens the ice along a line, from its first point to its last:

```json
"breaks": [{ "when": { "stage": "back" }, "points": [[900, 0], [-300, 0]], "width": 1300, "speed": 12 }]
```

After `when` the edge of the open water moves along the line at `speed` metres per second, across the whole `width`, floe by floe. A short line with a large `width` breaks up a bay from the sea to the shore, a narrow one opens a channel. Its ends are straight. Cracks run 40 m ahead of the edge. An escort and civilians in the way of it run, at `flight` metres per second, so give them a chance: whoever it catches drowns, and vehicles sink. A mission can have 4 of them, on ice that the line itself crosses.

A ship with `cuts` breaks the ice by itself and leaves a channel that many metres wide wherever it goes, along its `waterway` or `voyage`. The channel ends where the ship stops or sinks, and other ships can follow it. Make it wider than the widest of them. A ship with a `voyage` over ice needs `cuts` of its own or of another ship, and the check says so:

```json
{ "kind": "freighter", "at": [700, 420], "waterway": "lane", "when": { "time": 30 }, "cuts": 16 }
```

## Burning grain

On a map with [`ripe` grain](#fields) a mission has its own `wind`, because otherwise each game has a random one. `grain` puts the share of the crop still standing on the screen, all fields of the map together, and the mission is lost below that number, whoever lit the fire. `fires` light it by plan, for example when the enemy gets to a place:

```json
"wind": [-5.5, -2.5],
"grain": 35,
"fires": [{ "when": { "stage": "turn", "reached": "north-end" }, "at": [-42, -156], "radius": 8 }],
"losses": [{ "when": { "ablaze": "granary" }, "say": "lostGranary" }]
```

- A `wind` in a [stage](#stages) turns the fires that already burn. It takes a few seconds, and `[0, 0]` is calm: the fire only creeps.
- The condition `burnt` is met once fire has come to the grain in a mark, `ablaze` once a building in it has caught fire from the grain.
- Each fire remembers who lit it, also when it spreads. Whoever dies in a fire of the player counts as killed by the player, a civilian as a victim. The dead of a fire from `fires` or an enemy do not count.
- A small flame beside the sight says that the chosen gun would light grain there.
- The clock hurries while no enemy is active and the fire does not, so give stages about fire `waits`.
- A field the enemy will light needs a way out: warn on the radio before the wind turns, and leave time to burn a strip in front of what must not catch fire.

The mission step of the editor has the wind, the grain and the fires, and a stage has its own wind. A point on the map turns the wind.

## Stages

A mission can go on after its `goal`. Each entry of `stages` is the next stage, and only the last one can win the mission. Every stage can lose it.

```json
"goal": { "type": "escort", "squad": 3, "vehicles": 0 },
"marks": { "north-gate": { "at": [-84, -32], "radius": 8 }, "south-gate": { "at": [-84, 32], "radius": 8 } },
"stages": [
  [
    { "id": "north", "when": { "route": 150, "fallen": "north-gate" }, "escort": { "road": "north", "from": 0, "to": 270 } },
    { "id": "south", "when": { "route": 150, "fallen": "south-gate" }, "escort": { "road": "south", "from": 0, "to": 270 } }
  ],
  { "id": "hospital", "goal": { "type": "defense", "seconds": 120, "defenders": 4, "vehicles": 0 }, "blackout": true },
  { "id": "leave", "goal": { "type": "evacuation", "civilians": 20, "defenders": 0, "squad": 3 }, "escort": { "road": "yard", "from": 0, "to": 40, "boards": true } }
]
```

A list inside the list is a branch: the first stage in it whose `when` is met is taken, and the others never come. Give a branch that waits for the player one more way with `after`, or the mission can stand still.

| Field | Meaning |
|---|---|
| `id` | name for the `stage` condition |
| `when` | when the stage begins; without it, once the goal before it is won. Here `after` alone counts from the stage that is on |
| `goal` | the new goal, counted from the start of the stage; without it the old one goes on with its clock |
| `objective` | the new point of the goal, only in a mission without an escort |
| `area` | the new radius in which the player can aim, for a fight that moves on; whoever waits in the added part can be shot from then on |
| `escort` | another road for the squad: `road`, `from`, `to`. It walks straight to `from`, so start the stage close to it. At `to` it stops and guards the place, or with `boards` gets into the transport once no enemy is in sight. A squad with a convoy cannot change its road, only go on along the same one |
| `transport` | `train` or `vehicle`: where people board from now on, or `foot`: they walk to the `haven` |
| `blackout` | `true` turns the city lights off for good |
| `signalsOff` | `true` puts out the blinking lights of our people and vehicles while this stage is on, so that only an enemy with a stolen light still blinks |
| `waits` | `true` keeps the clock from hurrying in this stage while no enemy is active: for a squad that waits for the player's choice, so that its `after` means real seconds |
| `quench` | a mark where everything that burns goes out, for example a burning `wellhead` |
| `weather` | the weather from now on, with the fields of [the map](#weather) except `snowRoofs`, or `null` for a clear sky. It changes over about 8 seconds; another kind, or a squall, comes only when the old weather has gone. The seconds of its `passes` count from the start of the stage; keep the first one about 90 seconds away when the weather before it has to go first, because the clock hurries while no enemy is active |
| `wind` | the wind from now on, as in the mission; it changes over a few seconds |

An ambush by a road the escort does not start on needs that `road`, so that it lies facing it. Enemies of a branch that was not taken stay on the map asleep and still count as not beaten.

## A contract

A contract (Demolka, Wrecking) is one order in an empty district: this building must fall, those must stand, and the heavy shells are counted. It takes place on the map of any mission and never changes that map; what it needs besides it brings along in `objects`. It is a file of its own kind in `src/missions/contracts`:

```json
{
  "map": "pass",
  "objects": [{ "model": "tower", "x": -60, "z": -134, "turn": 0.55 }, { "model": "villa", "x": -44, "z": -108, "turn": 0.55 }],
  "objective": [-66, -130],
  "goal": { "type": "contract", "wins": { "fallen": "hotel", "blocked": "road" }, "spares": ["south"], "shells": { "g40": 42, "g105": 16 }, "thrifty": 9 },
  "marks": { "hotel": { "at": [-60, -134], "radius": 6 }, "road": { "at": [-83, -120], "radius": 9 }, "south": { "at": [-44, -108], "radius": 6 } },
  "radio": [{ "when": { "leaning": "hotel" }, "say": "radioHotelLeans" }]
}
```

These fields are enough. `objects` has the fields of the `objects` of a map, up to `limits.extras` of them, and is `[]` when the map has everything. `furnish` in `src/maps/furnish.js` puts them on the map when the contract loads, so the mission and the other contracts there never see them. `marks` may be left out in free fire.

To hit the upper storeys the sight has to go past the building, so in a contract it reaches `flight.site` metres around `objective` on every side, even beyond the `area` of the map (`areaOf` in `src/missions/order.js`). That is why `betweenblocks` can stand at the edge of the city. The check refuses an `objective` so far out that this circle would leave the map.

A contract also takes everything that can happen to a place, with the same meaning as in a mission: `wind`, `grain`, `fires`, `losses`, `lifts`, `floods` and `breaks`. `events` and `eventSense` in `src/missions/validate.js` and `eventSections` in `src/editor/panel.js` hold these fields for both, so a new one works in contracts at once. That is how the water of `closedcanal` sets the time limit, the grain behind the houses of `drysummer` must not catch fire, and `icebreaker` ends on the ice of a frozen harbour. Enemies, vehicles, stages and an escort belong to missions only.

| Field of the goal | Meaning |
|---|---|
| `wins` | one or more of the conditions that `conditionTypes` marks with `wrecks`: `fallen` (one building with a `frame` at the mark), `razed` (all of them) or `blocked` (a road to bury in rubble) |
| `spares` | marks with what must survive. Every building with a `frame` inside is protected, so one ring can hold a whole street. A mark without such a building, with its middle on a road, protects the road: no rubble may block it |
| `shells` | shells for the whole contract: `g105` and optionally `g40`. A gun left out is not available. Realistic mode multiplies them by `shells` in `src/config/modes.js`, because wind and spread cost some. The 25 mm does not open rooms and never runs out |
| `thrifty` | the most 105 mm shells for the third tick |
| `unbreakable` | optional: models that nothing breaks in this contract, for example the cranes of `icebreaker`, which stand in the way of a fair shot. Only models without a `frame`; a building is protected with `spares` |

`{ "type": "contract" }` alone is free fire: no goal, no end and no limit for any gun, in realistic mode too. So it takes no `losses` and no `grain`.

In free fire the player sets the power and speed of the guns from 100% to 400%, in the briefing and in the pause. `boosts` in `src/config/guns.js` says which gun has which slider, and `boost` holds their range. Power multiplies the damage, and the radius and the push of the blast grow with its cube root (`wave`). Speed multiplies the rate of fire, shortens the reload and lowers the recoil of a single shot. The values are kept with the other settings and count only in free fire (`boosted` in `src/combat/weapons.js`). A direct hit takes at least `direct` of the strength of a room; a shell with less damage than `full` in `rooms` takes less in proportion, so the 25 mm needs more hits.

A gun marked `free: true` in `src/config/guns.js` exists only in free fire. `gunsFor` gives the guns of a mission, and `state.ammo` holds only those, so the buttons, the keys, the briefing and the ammunition follow it. The bomb `b250` is one of them. Two more fields make it a bomb:

| Field | Meaning |
|---|---|
| `fuse` | seconds from the hit to the explosion. The gun drops a dark body instead of a glowing shell. In a building with a `frame` it goes straight down through the rooms that stand (`bore` in `ruins.js`), throws dust at the roof and at every floor, and explodes in the middle of the lowest one. Anywhere else it explodes where it hit |
| `reach` | for an explosion inside a building: the part of `blast` in which it breaks rooms of that building, `rooms.reach` when missing. The next buildings get the usual part |

With the plain sliders one bomb brings down a `house` or a `townhouse`, and one half of a `tenement`, a `rowhouse` or `flats`. A `theatre` loses 12-25% of its rooms and falls after three or four, a `tower` loses 7-19% and falls after two to four, a `highrise` loses up to 5%. The bomb falls for about 5.5 s and the next one is ready after 8 s.

The goal is judged when no shell is in the air and nothing leans or falls any more:

| Result | When |
|---|---|
| `lostSpared` | a protected building has fallen, that is, no part of it is higher than half of its storeys. This one is checked first |
| `lostTarget` | rubble blocks a protected road, or every building named by `fallen` or `razed` has fallen, no fire is at them or on its way through the grain, and `wins` is still not met |
| a text of `losses` | its condition is met, for example `flooded` or `ablaze` at a mark |
| `wonContract` | `wins` is met |
| `lostShells` | the counted shells are used up, no fire is at the target or on its way there and `wins` is not met. A fire weakens a building, so it can still fall by itself; the radio says that the game waits, at most 50 seconds after the last hit, or up to five minutes for a large target of brick |

A win gives the tick `done`, `clean` when no protected building has lost a room, and `thrifty`. A loss gives none. `state.result` then has `ticks`, `firedShells` in `src/missions/order.js` counts the 105 mm shells used, and `progress.js` keeps the ticks of the best attempt (`ticksOf`, `saveTicks`) apart from the times of the missions. `state.ammo` holds the shells left, and `state.danger` is true while the chosen gun would hit a protected building. A contract has no stages. Nobody is left in the district, so all its windows are dark, whatever the `lit` of the map says, also on a map that otherwise shows none. Its rooms all have their plain strength, without `rooms.luck`, so the same hits always do the same, and the clock does not hurry although there is no enemy.

To add one:

1. In the editor press "File", "New contract" and pick a map. The house nearest to its middle must fall and the one next to it is protected. A map without two such buildings gets free fire.
2. In the objects layer add the buildings that the map lacks. Only they can be moved and removed; the map itself is a backdrop, and a contract has no other layers than this one and the mission.
3. In the mission layer set the texts (the place is the order in one sentence), the place in the menu, which marks must fall, be razed or be blocked, which are protected, the shells and the `thrifty` limit. The cards stand in two columns together with free fire, so keep the number of contracts odd. "Save to project" writes the file to `src/missions/contracts`, the texts and the place in the menu, and leaves the map alone. A contract must not have the file name of a mission or an escort. It counts neither for the campaign nor for the locks.
4. Run `npm run check`. Besides the usual things it reports a mark without a building, a building that must fall and is protected too, a `thrifty` above the shells and a goal that is met from the start.
5. Give the player a way to lose: something protected that the building can reach when it falls, few shells, water that comes or grain that burns. A target far from everything needs the tight limit. Leave a few metres between an own building and the next one, because the check does not mind when they stand in each other.
6. Play it from the editor or at `/?mission=<name>` and measure the shells before you set them. A careful player should have about a third left, and a careless one should win about every second time.

What to know about the buildings: a `tower`, the `highrise` or the `elevator` topples to the side with the most holes when one of its two lowest storeys gives way, and reaches about as far as it was tall. Broken higher up it sinks on the spot, like all lower buildings. The aircraft starts in the east and needs 84 s for a lap, so the south wall shows only after about 50 s. Leave 40 mm shells for the edges of a section: a 105 mm shell that strays by 3 m opens the next one.

The form (`src/editor/contract.js`) follows the data: `limits.shells` and `limits.spares` are the ranges and `conditionTypes` gives the conditions marked with `wrecks`, so a new one appears by itself.

## A new model

Models are plain data in `src/models/models.json`, and one entry holds everything about a model: how it looks, how strong it is, its rooms and its windows. No other file repeats any of it. The rules that all buildings share, such as how loads work or what a brick house breaks into, are in `src/config/destruction.js`.

`npm run assets` draws the shapes into `public/models.glb`. The drawing itself is `buildModel` in `src/models/geometry.js`. It needs no files and no Node, so a page can call it with the same data and get the near and the far model at once.

1. Add an entry:

```json
"shed": {
  "kind": "house",
  "triangles": [60, 30],
  "detail": 4,
  "warm": "ground",
  "warmer": [2, 12],
  "albedo": 0.45,
  "strength": { "health": 330, "frame": "brick", "walls": 0.6, "shelter": true },
  "windows": {},
  "shapes": [
    { "at": [0, 0, 0], "size": [6, 3, 4] },
    { "at": [0, 3, 0], "size": [6.6, 1.6, 4.6], "top": [1, 0] },
    { "at": [2, 3.4, 0], "size": [0.6, 1.8, 0.6], "fine": true }
  ]
}
```

2. Add its name to `model` in `src/locales/editor.pl.json` and `editor.en.json`.
3. Run `npm run assets`, then `npm run check`, which reports every wrong field, and also a `public/models.glb` built before the last change of the shapes or of the code that draws them. A change of `strength`, `structure` or `windows` needs no `npm run assets`.

The front looks towards +z. Keep the order walls, floors, roof, small parts.

| Field of a shape | Meaning |
|---|---|
| `at` | the middle `x`, the bottom `y` and the middle `z` in metres |
| `size` | width, height and depth in metres |
| `turn` | rotation in radians, like the objects of a map |
| `top` | how wide and deep the top is compared with the bottom: `[1, 0]` makes a roof with its ridge along x, `[0, 0]` a spire, more than 1 leans the sides out |
| `sides` | a column with this many sides in place of the box, or a cone when its top is narrowed to a point; a long column half hidden in a box makes the bow of a boat |
| `lump` | an uneven ball for crowns, bushes and rocks; the number decides its shape |
| `material` | what this part is made of, when it differs from the rest of the model; see [what is left](#what-is-left-of-a-destroyed-model) |
| `heat` | warmer or, below 0, colder than the rest, where 1 is the whole range of `warmer`. Colder parts stand out in infrared, while night TV shows only the slope of a face, so a balcony that should be seen on low quality leans out. Two parts with a different `heat` must not have sides in one plane, because they would flicker: make one of them 0.1 m smaller. `npm run check` reports such pairs |
| `fine` | `true` leaves a small part out of the far model |

| Field of a model | Meaning |
|---|---|
| `kind` | its group in the editor, one of `kinds` in `src/config/assets.js`; only `nature` can grow in layers of plants |
| `triangles` | the most triangles near and far. Faces hidden inside another shape are left out, and the far model also loses faces too small to see. A model still a little over the limit is simplified, one far over it first gets columns with fewer sides; the script says when simplifying tears a model, so mark more parts as `fine` |
| `detail` | how far the near model is used, larger is further |
| `warm`, `warmer` | the warm spot, one of `warmth` in `src/models/geometry.js`, and by how many degrees the coldest and the warmest part differ from the ground |
| `albedo`, `skin` | brightness, and the kind of surface on high quality, one of `skins` in `src/config/assets.js` (`building` when missing) |
| `material` | what the model breaks into, one of `materials` in `src/config/destruction.js`. When missing it follows from `skin`: brick for a building, steel for metal and vehicles, stone, or wood for plants |
| `cover` | radius of a trunk or rock, which gives cover and which people walk around |
| `sunk` | how deep the model sits in the ground |
| `afloat` | `true` for a model that stands only on water |
| `tree` | `true` for a tree that sways and falls over in an explosion; give it a `cover` |
| `strength` | how it takes hits and what it does in the game, see [below](#strength-of-a-building); a model without it cannot be destroyed |
| `structure` | how the building is divided into rooms, see [below](#buildings-that-break-room-by-room) |
| `windows` | shape and spacing of its windows, see [below](#windows-of-a-model) |

The cars and trains come from packs: instead of `shapes` they have `file`, the path in `assets-src`, and `fit`, the size in metres; one axis keeps the proportions, more axes stretch the model. The licence of a pack must allow use in a game. Models whose pack is not in `assets-src` stay as they are in `public/models.glb`.

### Strength of a building

A building that should collapse has a `strength`, and only `walls` is required in it. The code reads it as `buildings` from `src/config/destruction.js`.

| Field | Meaning |
|---|---|
| `health`, `walls` | points of damage it takes, for ever when `health` is missing, and the part of the height left standing as walls at the moment of collapse |
| `frame`, `reserve` | the building breaks room by room, see below; `health` is then the strength of one room |
| `roof` | the armor of a roof stronger than the walls, in points of damage, for a building with a `frame`: a shell of up to this `damage` does nothing to it, and a stronger one loses that much |
| `armor` | for a building without a `frame`: a shell takes this much less damage from it, 9 when missing. With 100 only the 105 mm gun hurts it. At half its `health` it cracks and water comes out of the lower side; it burns too, unless it is `cold` |
| `shelter` | civilians hide inside, and squads with `arrival` can step out |
| `charge` | explodes when destroyed and sets off nearby charges |
| `blaze` | it burns from the start until something quenches it, and the number is the size of the fire |
| `low` | people see and shoot over it, but still walk around it |
| `sloped` | without a `frame`: a shell stops on the walls of the model itself and not on the box around it, for wide slopes such as a dam |
| `cold` | it never burns, and its pieces and dust are no warmer than the ground: ice, stone or bare concrete |
| `long` | people, vehicles and sight treat it as a turned box instead of a circle, so they pass between neighbours; destroyed it tips over and stays, so give it `cover: 1`; one of the `rail` kind can also be a wagon of a train |
| `wreck` | a parked vehicle: destroyed it burns out and stays in one piece, see [below](#what-is-left-of-a-destroyed-model), so give it `walls: 1` |
| `deck`, `cover` | a bridge span or a gate: whole it lets people through, destroyed it blocks the way in a radius multiplied by `cover` |
| `rises` | the span of a lift bridge and how many metres it goes up |
| `hoist` | a tower that holds the nearest span; people and vehicles pass through it |

### What is left of a destroyed model

The rubble is worked out from the same shapes that draw the model, so a new model needs nothing more. A box breaks along its walls and roof, a shape with `sides` into curved plates that stand and lie in a ring, a thin part becomes a beam. Faces hidden inside another shape are left out. A model from a pack breaks like a box of its size.

`materials` in `src/config/destruction.js` says how the pieces look and move:

| Field | Meaning |
|---|---|
| `pieces` | which pieces and in what proportion, out of `rubble.pieces`: `slab`, `sheet`, `lump`, `board`, `beam` |
| `thickness`, `density` | in metres and in kilograms per cubic metre of the piece as it is drawn. Together they give the weight of one square metre, and with it how far an explosion throws the piece: a sheet of steel flies, a slab hardly moves |
| `friction`, `bounce` | how pieces slide and jump |
| `albedo` | brightness |
| `standing` | share of the pieces at the ground that stay standing as remains of the walls |
| `roof` | another material for pitched roofs, for example wood on a brick house. A roof is any shape whose `top` is narrower than `rooms.attic.taper`, so a chimney, a tower or a stone cap that narrows as much says its own `material` |
| `lid` | `true` when a round roof comes off in one piece |

What a building does when destroyed follows from its data: one with `wreck` burns out in one piece, a `long` one, such as a wagon, tips over, one with a `charge` bursts at once and throws its roof up, one more than `rubble.slender` times taller than wide topples away from the hit and breaks when it lands, any other sinks and falls apart. `walls` has no effect on the first four.

A wreck looks the same whether the vehicle was parked or driven by somebody, because `src/world/wrecks.js` draws both and `wreck` in `src/config/vehicles.js` holds the numbers: `glow`, `cooling` and `albedo` say how it looks, `density` in kilograms per cubic metre how heavy it is for its height, `torn` how many sheets fly off compared with a building, and `stirs` the least speed in metres per second at which a blast moves it. So the 105 mm gun throws a car a few metres, sometimes onto its side, the 40 mm gun shifts it, and a tram hardly moves. A driven vehicle also blows up its own fuel, and `hop` is how fast that throws it up; later blasts move only the parked ones. Houses within `reach` metres stop a flying wreck.

A building with a `frame` that sinks on the spot does not fall apart at the end but all the way down (`pour` in `rubble.js`). Every prepared piece breaks off where its wall meets the ground, the roof ends up on the heap, the heap rises with the fall and dust rolls out at the foot from the start (`falls.billow`). `rubble.spread` holds the numbers: `speed` and `up` of the pieces, `over`, how far from the wall the small ones may land, here not past a pavement, `crushed`, how much smaller the big ones get, `grit`, the size of the small ones, and `inside`, the share of them that lies on the heap. The small ones (`gravel.js`) only fly in an arc and lie still, without physics: `quality.grit` for one fall and `quality.gravel` on the map. A body that topples stays in one piece until it lies almost flat (`lies` in radians), then each part lands and drives out dust and small pieces (`slam`: `puffs` of the given `size`, a `grit` share of the pieces of `quality.grit`, thrown up to `reach` metres).

`quality.chunks` is the most big pieces on the map. When `rubble.worn` of it is used, the oldest sink into the ground at `rubble.sinks` metres per second. `quality.loose` is the most that move at once. Above it new pieces lie down at once, and old ones do not stir.

### What stops an explosion

A blast spreads in straight lines and buildings that stand hold it back. Each metre of the way that runs through one costs as much as `blasts.walls` metres of open air (`src/config/destruction.js`), so the `blast` behind it gets shorter, down to nothing. This covers people, vehicles, parked cars, tanks, other buildings, trees, lamp posts, bodies and rubble. In a building with a `frame` only the rooms that still stand count, so a wave passes through a hole.

The buildings take the hit first, the nearest before the others. What the explosion destroyed protects nobody, what it left standing does. Bridges, gates and the dam hold nothing back, because people stand on them. The red sight does not know about walls: it warns of everything within `blast`.

`feltFrom` in `src/world/buildings.js` holds the rule. Ask it for the charge that is felt at a place, and never compare a distance with the `blast` of the shell alone.

A blast fells trees and lamp posts within `blast` × `blast` × `trees.reach` metres, but never beyond the `blast` itself.

### The push of an explosion

Everything an explosion moves asks `shove` in `src/combat/blast.js`: rubble in the air and on the ground, bodies, smoke that hangs nearby and the glowing fragments. The push goes away from the middle and a little up, falls with distance and is weaker for things that are heavy for their area. Its numbers are `blasts` in `src/config/destruction.js`:

| Field | Meaning |
|---|---|
| `walls` | see [above](#what-stops-an-explosion) |
| `speed`, `reach` | speed next to the middle for each point of `push` of the shell, and how far the push goes compared with its `blast` |
| `lift`, `stray`, `luck` | how much of the push goes up, how much to a random side, and how much the speed differs |
| `weight` | the load in kilograms per square metre that halves the speed |
| `smoke`, `body` | loads of smoke and of a body |
| `still` | speed below which lying rubble does not stir |
| `fragments` | the glowing fragments: how many (`count` × blast to the power of 1.5, never more than `most`), how heavy and large, how they fly and bounce, how many leave a trail of smoke (`trails` × blast). They are only a picture and hurt nobody |

### Buildings that break room by room

A building with a `frame` is a grid of rooms. A shell opens the room it hits, and the open ones are empty, burn and throw rubble down. Only the rooms that still stand next to or below an open one get a wall or a floor, and rooms with nothing under them break off, so nothing is left hanging. The cuts are made in the picture only, so this works with every model.

A direct hit takes at least the `rooms.direct` part of what a room can take, so any shell stronger than `rooms.armor` opens a wall or a roof in two hits; only the stairs of a `core` take more. A hit up to `rooms.cracked` metres from a room that is already cracked counts for that room. A building with a `roof` is different from above: a hit up to `rooms.roof` metres below its top never counts as direct and has to beat that armor, so the 40 mm does not open a `casemate` with `"roof": 250` and the 105 mm opens a room in two or three hits. Its walls break like any other. Until its first room opens, a building is drawn as the plain model with the marks of the hits.

A pitched roof comes off by whole quarters, down to the floor of the attic. It is any roof from [what is left](#what-is-left-of-a-destroyed-model) without `fine` that covers at least half of a room and is at most `rooms.attic.storeys` storeys high. A quarter takes as many shells as one room, and it carries nothing, so the building does not come down because its roof is gone.

Each storey carries the rooms above it. When a room is open, its load moves to the others of that storey, most of all to those next to the hole. A room gives way when its load is `reserve` times larger than in the whole building, sooner the fewer rooms are left and a little sooner after a long fire or when it has burnt out. So hits low on one side count most, and hits near the roof only make holes.

Every room needs a standing room under it. Without one it holds only as a bridge, one room wide, between two standing rooms on opposite sides of its storey. In a frame with `hangs`, such as `core`, it also holds next to a standing room, that many rooms far. Everything else is adrift (`adriftIn` in `src/world/loads.js`): it cracks for `falls.strain` seconds and then breaks off as one piece, together with the quarter of the roof above it. So one opened room at a corner of the ground floor brings down the whole corner. A storey of a part with no support at all brings down the part. `scars` follow the same rule: what would hang over them is missing from the start.

An opened room burns for `rubble.fire` seconds, and the windows of a burning room glow. In a frame with `burns` the fire also goes on: a room lights the ones next to it after the seconds given in `rooms.leaps`, soonest the one above. A room that burnt out is black and carries less by the share in `burns`, and a burnt-out quarter of the roof falls in. The rubble on the floors darkens too, within `rubble.fire` seconds down to the `rubble.charred` part of its brightness, and what breaks off later is as dark as the building has burnt. So one shell burns out a whole house in about three minutes, and its walls mostly stay. Civilians run from a burning house to the nearest other one, and nobody inside dies of the fire itself, only when something falls. The fire does not jump to other buildings. Burning grain lights the ground floor of a house. A flood or `quench` puts the fire out.

A building counts as `fallen` when at most the `rooms.fallen` part of its storeys stands. One that lost only its pitched roof has not fallen.

A building stands and falls by halves, or by the parts from `splits` in its model, and each part carries only itself. A house so loses one half first and the other after more hits. When a storey of a part no longer holds:

- a low part comes down on the spot, and the storeys below the broken one stay standing,
- a part higher than `falls.high` leans for a while, then topples towards the side with the most holes, or comes straight down when it is damaged evenly. It crushes people, vehicles and buildings where it lands. Its rubble blocks the road and gives cover, and the dust stops aimed fire for `falls.veil.lasts` seconds. Over water it sinks the boats and ships under it, and the rubble starts at most `falls.shoal` metres below the surface, so it shows and closes the channel for good. When the player caused the fall, its victims count as theirs.

Everything here is plain data in `src/config/destruction.js`:

| Field | Meaning |
|---|---|
| `frames` | kinds of frame, `brick`, `vault`, `panel`, `hall` and `core`: `reserve`, `rest` as the share of the load an open room still carries while something stands on it, how many times stronger the rooms of a `core` are, and `hangs`, how many rooms a storey may stick out over a hole. `burns` marks wooden floors: the fire goes from room to room, and a burnt-out room is weaker by this share. `vault` is a brick building with stone vaults instead, such as a fort or a cathedral. A building can have its own `reserve` |
| `loads` | how much stronger the lower storeys are, and how fire weakens them |
| `falls` | when a building topples, how long it leans, how long hanging rooms hold (`strain`), how it breaks up, its rubble and dust |
| `rooms` | size of a room, how shells damage it (`armor`, `direct`, `cracked`, `roof`), `attic`: what counts as a pitched roof, `leaps`: how soon the fire reaches the room on each side, `ablaze`: how warm a burning one is, what is seen inside, `scars` |

The rooms are read from the shape of the model. A model can describe them itself with an optional `structure` in its entry in `src/models/models.json`, and every field in it is optional:

```json
"structure": { "storey": 2.8, "rooms": [3, 2], "core": [[1, 0]], "splits": [2], "albedo": 0.3 }
```

| Field | Meaning |
|---|---|
| `storey` | height of a storey in metres, `rooms.storey` when missing; the windows do not follow it, so give the model its own `rise` in [`windows`](#windows-of-a-model) too |
| `rooms` | number of rooms along x and along z on one storey; about 6.5 m each when missing |
| `core` | rooms with the stairs and lifts, as `[x, z]` counted from 0 at the corner with the lowest x and z; they carry more and take more shells, by the `core` of the frame |
| `splits` | first rooms along x of the parts that stand and fall on their own, counted from 0: with 6 rooms, `[3]` makes two towers and `[]` one part; two halves when missing |
| `albedo` | brightness of the inside |
| `open` | the parts that are one open space, see [below](#halls-and-other-open-spaces) |

#### Windows of a model

A model with `windows` has windows, and one without the field has none. Every field in it is optional and takes its value from `windows` in `src/config/scene.js` when missing, so `{}` gives the usual windows of a block of flats.

```json
"windows": { "gap": 3, "rise": 8, "sill": 2.4, "size": [1.2, 5], "arch": 1, "lean": 0.1, "lit": 0.4 }
```

| Field | Meaning |
|---|---|
| `gap` | metres from the middle of one window to the middle of the next; the windows stand centred on the wall |
| `rise` | metres from one row to the next, `rooms.storey` when missing; a wall lower than this has none |
| `sill` | metres from the bottom of the row to the bottom of the window |
| `size` | width and height of a window in metres; keep the width below `gap` and `sill` with the height below `rise` |
| `arch` | height of the rounded top in metres, 0 for a square one |
| `lean` | how far a wall may lean and still have windows, from 0 for upright walls only; a low value keeps them off a spire or a curved roof |
| `lit` | share of the windows that shine, in place of the `lit` of the climate; 0 for a ruin or loopholes. In contracts all are dark |

The windows are painted on the walls, so they add no triangles, and they go with the wall when a room is opened.

#### Halls and other open spaces

Without `open` every room is closed. An open space joins rooms of the grid for the picture only: the same shells open and fell the building, and the same people die. Seen through a hole it has no walls or floors between its rooms, one floor at the bottom, the inner side of the walls and roof that still stand, and the things listed in it.

```json
"open": [{ "from": [0, 0, 0], "to": [2, 3, 1], "things": [
  { "at": [0, 0, 0], "size": [0.4, 5.5, 0.4], "times": [6, 2], "step": [4.5, 11] },
  { "at": [0, 7, 2.9], "size": [6.4, 0.3, 0.3], "turn": 1.5708, "tilt": 0.46, "times": [6, 1], "step": [4.5, 0] },
  { "at": [-4, 0, 0], "size": [2, 3, 2], "round": "up", "warmth": 40 }
] }]
```

| Field | Meaning |
|---|---|
| `from`, `to` | the first and the last room as `[x, storey, z]`, counted from 0; the whole building when missing. The space can take the attic too, and then a hole in the roof shows the floor. Rooms left out stay closed, with a wall towards the space. When two spaces share a room, the later one gets it |
| `apart` | `"floors"` makes every storey its own open floor with the same things, `"shafts"` every column of rooms its own shaft, such as a bin for grain |
| `floor` | `false` leaves the floor out, for a ruin or a yard open to the sky |
| `things` | what stands and hangs inside: columns, trusses, a crane, machines |

| Field of a thing | Meaning |
|---|---|
| `at`, `size`, `turn` | as for a shape, but `at` counts from the middle of the finished model and from the ground, which matters for a model that is `sunk` or not centred. The floor on the ground is `rooms.inside.raised` high, and whatever starts below it stands on it. With `apart: "floors"` heights count from the floor of the first storey |
| `tilt` | raises its +x end, in radians, for a rafter |
| `round` | a cylinder in place of the box: `"up"` stands, `"along"` lies along its x |
| `times`, `step` | how many along x and z, and how far apart; `at` is then the middle of them all |
| `warmth` | degrees warmer than the ground, 4 when missing |
| `albedo` | brightness, `rooms.inside.thing` when missing |
| `fine` | `true` leaves it out on low quality |

A thing on the floor is crushed when the room it stands in opens. A thing higher up stays bare over the hole until the room one storey lower opens too, so trusses outlive the roof. To make a hall break in bays, put the trusses on the borders of the rooms. Cut a long beam into pieces about as long as a room, because each piece belongs to the room at its middle.

One building has at most `limits.model.pieces` things, repeated ones included. All buildings together draw at most `quality.blocks` pieces, and things fill at most the `rooms.inside.share` of it, so the walls and floors of older ruins stay.

Conditions read two facts from every building, with a `frame` or without: `fallen` is true when it counts as destroyed, and `leaning` while it is about to topple. It is `alive`, and people can hide in it, until its last part comes down.

`src/world/plans.js`, `loads.js` and `scars.js` read this data and draw nothing, so another tool can ask them which rooms a building has and whether it would stand.

## A new vehicle

1. Add the model as above.
2. Add an entry to `src/config/vehicles.js`: model, side, strength, speed and optionally a weapon. The speed is used by every vehicle that drives outside a convoy.
3. Add the name to `vehicle` in both editor files.

Outside a convoy, a vehicle with a weapon finds targets and changes position by itself. A vehicle without one drives in the convoy (`offset`) or along its own road (`at` and `road`) or line on the water (`at` and `waterway`), carries civilians (`at` and `voyage`) or stands still. With `afloat: true` and its `draft` in metres it floats: 3 for the `ferry` and the `freighter`, 1 for the `barge`. With `seats` it fetches people from the roofs of [a flooded city](#a-flooded-city).

## A new condition

1. Add its function to `conditions` in `src/core/triggers.js`, and to `conditionTypes` in `src/config/conditions.js` what it `takes`: `seconds`, `metres`, a `mark` or a `stage`. The check and the editor read this table. The form of a trigger in the editor is built from it, so a new condition appears there by itself. `wrecks` marks those that can win a [contract](#a-contract), because only destruction meets them.
2. Add its name to `condition` in both editor files.
3. If it needs something else in the mission or on the map, such as an escort or a train, name that under `needs` in `conditionTypes`. A new need is one entry in `needs` in `src/missions/validate.js`: the editor keeps the condition grey until it is met, and the check reports its `code`.

A new place for a trigger goes to `triggersOf` in the same file, because the check and the editor find all triggers there.

## A new field in the editor

First add the field to the check in `src/missions/validate.js` and its range to `limits.js`. Then:

- **A stage:** one line in `stageFields` in `src/editor/story.js` and its name as `stage.<field>` in both editor files. The list of stages then shows it too.
- **A group, a vehicle or a train:**
  1. Say in `belongs` in `src/editor/unit-rules.js` when it makes sense, below the fields it depends on. A field that always does needs no entry.
  2. Add its input to `groupForm`, `vehicleForm` or `trainForm` in `src/editor/unit-forms.js`, behind `fits` if it has an entry: `switchField` for `true`, `numberField` for a number (with `start` it may stay empty), `nameField` for a road, track or waterway, `markField` from `when.js` for a place, `signalFields` for an optional trigger.
  3. Add its label to both editor files.
  4. If it is a point or a metre, add it to `src/editor/unit-handles.js`, and a metre also to `marksOf` in `src/editor/marks.js`.
- **Anything else:** its input in the form of the item in `src/editor/forms.js`, made of the fields from `fields.js`, and its label in both editor files.
- **A trigger** under any name: `triggerFields(item, optional, { key, label, none })` from `when.js`. `none` is the text for no trigger. Add it to `triggersOf` in `validate.js`, or the names in it will not follow when a place or a stage is renamed.
- **A new list:** its group in `homes` in `src/editor/items.js`, `names` in `names.js`, its form in `forms` in `forms.js` or `unitForms` in `unit-forms.js`, and a title, a list and an "add" button in `panel.js`. `add` from `tools.js` makes the list when there is none yet, and `dropEmpty` in `items.js` names the ones that go when they are empty. Radio messages are the shortest example.
- **A field with the name of a place** that is not a trigger: also `linksOf` in `src/editor/links.js`.

## A new mission goal

1. Add the starting numbers to `src/config/goals.js`, the optional ones to `goalOptions` there, and their range to `limits.goal` in `src/config/limits.js`.
2. Add the logic to `src/missions/goals.js`: the `status` counters, `update()` and `outcome()` with the reason for the result. A goal is created when its stage begins, so measure time from then.
3. In `src/missions/validate.js` add to `available` what a mission can offer for these numbers, and other conditions to `goalSense`.
4. Add the texts of the counters, reasons and briefing conditions (`limit`) to `pl.json` and `en.json`, and the names of the goal and its numbers to the editor files. The check reports a counter, a reason or a radio message in the code that has no text.

## A new squad behaviour

An order is one function in the `orders` object in `src/units/squads.js`. If missions should be able to use it, also add it to `startOrders` in `src/config/tactics.js`, with `true` when it needs a trigger, and name it in the editor files. Keep the numbers in `tactics.js`.

## Texts and languages

The keys are the same in both languages, and `npm run check` makes sure none is missing. A new language needs two files in `src/locales`, for the game and the editor, its name under `settings` in every game file, an entry in `src/core/i18n.js`, `src/editor/texts.js` and `locales` in `src/editor/words.js`, a place in `src/config/languages.js`, and in `src/core/settings.js` a rule for the browsers that start in it (`defaults`).

## Difficulty

The strongest levers are the number of enemies and the triggers in the mission file, accuracy in `people.js` and the retreat thresholds in `tactics.js`. For aiming they are `sway` and `spread` in `modes.js`, `kick` in `guns.js`, and `oval` and `swings` in `scene.js`. A good reference point: without shooting the mission is lost, while a slow and inaccurate player still has a chance to win. Play the mission several times after every change, because randomness is high.

To measure a change, let a simulated player play from the project folder:

```
node tools/study.mjs pass,port slow,novice 8
HUNT=1 node tools/study.mjs port good,ace 5
node tools/simulate.mjs pass good arcade desktop verbose
```

- `study.mjs` takes missions, players, games for each pair and the mode. `simulate.mjs` plays one game: mission, player, mode, `desktop` or `touch`, and `verbose` for a log.
- Players from weakest to strongest: `novice`, `slow`, `fair`, `good`, `ace`; `none` does not shoot.
- With `HUNT=1` the player also shoots enemies who are still waiting. In PowerShell set it with `$env:HUNT = '1'`.
- `SIM_ROOT` points at another copy of the project with its own `node_modules`, for comparing versions. `SIM_UNTIL` ends a game after that many seconds.
- `SIM_FELL=boats:malthouse,granary:granary:wave` lets the player fell the building with `scars` at a mark, from the stage before the colon, and up to the stage after the second one if there is one. Without it nobody makes the ways over rubble.
- `SIM_BRIDGE` is a second from which the player shoots down a bridge, even with people on it.
- In a mission with stages the player shoots at the first open mark with a `fallen` or `broken` condition, or at the one named in `SIM_MARK`; `SIM_MARK=none` leaves them all alone. With `SIM_STOP=1` the player stops a moving enemy train inside the area while a stage with a `short` condition can still begin.
- In a mission with `grain` the player uses the 25 mm wherever a shell would light it. `SIM_BURN="home:212:-60,home:212:60"` lights it with the 40 mm at these places, each a stage, x and z.
- It runs the game code without graphics, so it says nothing about looks, frame rate or how aiming feels.
