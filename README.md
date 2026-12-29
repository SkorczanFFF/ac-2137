<h1><img src="public/logo.svg" alt="AC-2137" width="320"></h1>

**Play in the browser: [ac-2137.vercel.app](https://ac-2137.vercel.app)**

![AC-2137](public/share.jpg)

You are the gunner of an aircraft circling above a battlefield at night. You watch the ground through an infrared or night TV camera and cover the people below with three guns: 25, 40 and 105 mm. There is nothing to install and no account, and it runs on a computer and on a phone.

- **16 missions**: escorts, evacuations and defences, with storms, floods, breaking ice and burning fields.
- **Buildings that break room by room**: walls open, storeys fall, and a tower can be dropped where you want it.
- **Wrecking**: contracts with a counted number of shells, and Free Fire without limits.
- **A map and mission editor** in the browser, the same one the missions are set in.
- **Polish and English.**

The missions, characters, texts, maps and sounds are original. The game is built with three.js and Rapier, in plain JavaScript.

## Missions

| Mission | Task |
|---|---|
| The Pass | Bring a squad with two ambulances to the next village through a forest full of ambushes. |
| The Harbour | Hold the quay until the ferry with civilians leaves. |
| Backwater | Stop the trucks escaping over the causeways and spare the ones carrying prisoners. |
| Salt Pan | Lead the crew of a crashed plane across salt that hides people from the infrared camera. |
| Well Four | Cover the firefighters at a burning well that blinds the cameras. |
| Industrial Zone | Destroy the fuel tanks without killing the workers. |
| Station White | Hold two distant outposts on the ice, then get the recordings out across the airfield. |
| The Crossing | Get the residents over the bridge, destroy it at the right moment and cover their truck. |
| City Centre | Get a squad through an occupied city to the hospital and drive its people out. |
| The Last Train | Cover the people on their way to the last train and choose where to stop the enemy one. |
| Fort Leszczyna | Lead a squad into an old fort, hold it, and drive its prisoners out through the only gate. |
| The Drawbridge | Raise a lift bridge for a ship full of people and guard it down the river to the sea. |
| Thin Ice | Bring the people of a frozen ship home over ice that your heaviest shells break. |
| The Dam | Keep a dam standing in a storm and choose which bank its water takes, once the people there are safe. |
| High Water | Drop tall buildings across a flooded town, so that people cut off by the water can walk home over the rubble. |
| Harvest | Guard the last grain of the area, where your heavier shells light the fields and the fire runs with the wind. |

Missions unlock one after another. The briefing lists the conditions of each one. Killing too many civilians or friendlies yourself always means defeat.

Wrecking, below the missions in the menu, is a mode without enemies: bring down the marked building with a counted number of shells and leave its neighbours standing. Free Fire has no goal and no limit, and you can raise the power and speed of the guns there, before the start or in the pause. It also has a fourth weapon: a 250 kg bomb that goes through the roof and the floors and blows up at the bottom. The contracts open after the first mission won.

## Getting started

You need Node.js 26.

```
npm install
npm run dev
```

The game runs at http://localhost:5173 and the map and mission editor at http://localhost:5173/editor.html. Players find the editor in the menu below the eight missions of the campaign, once none of these is locked.

| Command | What it does |
|---|---|
| `npm run dev` | development server with live preview and saving from the editor to the project |
| `npm run phone` | the same, but visible in the home network; the console prints the address for the phone, which cannot save to the project |
| `npm run check` | checks maps, missions, texts and models |
| `npm run build` | builds the production version into `dist` |
| `npm run preview` | serves the built version from `dist` |
| `npm run assets` | builds `public/models.glb` from `src/models/models.json` and the packs in `assets-src` |

Useful addresses:

- `/?mission=works` opens the chosen mission straight away; the name is a file in `src/missions` without its extension,
- `/?unlocked` unlocks every mission in the menu for as long as it stays in the address; wins are saved as usual,
- `/?mission=local` opens the mission last played from the editor in this browser.

## Controls

| Action | Mouse and keyboard | Phone |
|---|---|---|
| Aim | move the mouse | one finger |
| Fire | left button, can be held | FIRE |
| Zoom | wheel, or pinch on a touchpad | two fingers |
| Default zoom of the gun | Z | double tap |
| 25, 40, 105 mm gun | 1, 2, 3 | circles around FIRE |
| 250 kg bomb, in Free Fire | 4 | circle above FIRE |
| Camera | C | icon at the bottom left |
| White or black hot | T | icon at the bottom left |
| Track friendlies | F | icon at the bottom left |
| Pause | P or Esc | icon at the top left |

The aircraft flies an uneven oval around the target, and the sight moves with it, so the ground slides under the crosshair. Keep correcting your aim, and fire in short bursts, because recoil lifts the sight too. The sway is stronger in realistic mode and gentler on touch screens.

On a phone you play missions in landscape, and only the menu and its settings also work in portrait. Turning the phone to portrait during a mission pauses the game and asks you to turn it back. On Android, turning the phone switches to full screen. On iPhone, add the page to the home screen (Share, Add to Home Screen) and start the game from there. Low quality is chosen automatically on touch screens, and you can change it in the settings. High quality gives a sharper image with moon shadows and richer fire and smoke, and needs a faster graphics card.

## Map editor

The editor opens the last draft, or the first mission. The seven steps on its left lead from the map and terrain to the units and the goal, and "Help" explains them. It works on a phone in landscape too.

| Action | Mouse and keyboard | Phone |
|---|---|---|
| Move the map | drag an empty place | one finger |
| Zoom | wheel, or pinch on a touchpad | two fingers |
| Pick | click | tap |
| Move what lies on the map | drag it | pick it, then drag it |
| Add a point to a road or a shore | click or drag a plus | tap a plus |
| Duplicate, delete | Ctrl+D, Del | buttons at the bottom |
| Undo, redo | Ctrl+Z, Ctrl+Y | buttons at the top |
| Save | Ctrl+S | "File" at the top |
| Stop adding, deselect | Esc | "Finish", the cross |

The "Errors" button lists what has to be corrected, and picking an error shows the place. A change that would go over a limit, such as one road point too many, is undone at once with the reason. "Play" starts only a mission without errors. The draft saves itself in the browser, but there is only one, so a new, opened or imported mission replaces it. To keep a mission, use "Export file" in the "File" menu and later "Import file".

## Stack

| Layer | Tool |
|---|---|
| Graphics | three.js (WebGL2), custom shaders for both cameras |
| Physics | Rapier (WebAssembly): bodies, wrecks, rubble |
| Sound | Web Audio, every sound is generated in code |
| Interface | plain HTML and CSS, no framework |
| Language | JavaScript, ES modules, no TypeScript |
| Build | Vite |
| Models | glTF, simplified with glTF Transform and meshoptimizer |
| Progress | the browser's localStorage, no server and no accounts |

## Deploying to Vercel

The production version is only static files. The settings are in `vercel.json`: Vercel runs `npm run check` and `npm run build`, so a broken map stops the deployment.

With GitHub: push the repository, choose "Add New Project" in Vercel and select the repository. The address of the page in link previews and for search engines comes from the domain set in Vercel, so "Enable access to System Environment Variables" must stay on in the settings of the project, under Environment Variables. After a change of the domain, deploy again. Every push to `main` goes to production, and other branches get preview addresses.

Without GitHub, from the project folder:

```
npx vercel
npx vercel --prod
```

The first command asks you to log in and gives a preview address, the second one deploys to production.

The editor works on Vercel too, but it cannot save to the project. You can still play your own mission there, save it to a file and load it back.

## Documentation

- [Code map](docs/code-map.md): what is where and how it works together
- [Extending the game](docs/extending.md): how to add a map, mission, vehicle, model, goal or text

## Assets

The cars and trains come from the [Kenney](https://kenney.nl) Car Kit and Train Kit under the CC0 licence. Everything else is our own: buildings, trees, rocks, boats and industry, drawn from the shapes listed in `src/models/models.json`. The source packs are not in the repository. To change the cars or trains, unpack them into `assets-src` as the paths in `src/models/models.json` show.
