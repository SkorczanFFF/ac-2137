<h1><img src="public/logo.svg" alt="AC-2137" width="320"></h1>

A browser game built with three.js. You fly a circling aircraft above a battlefield, watch the ground through an infrared or night TV camera, and cover the people below with three guns. The missions, characters, texts, maps and sounds are original.

| Mission | Task |
|---|---|
| The Pass | Bring a squad with two ambulances to the next village through a forest full of ambushes. |
| The Harbour | Hold the quay until the ferry with civilians leaves. |
| Backwater | Stop the trucks escaping over the causeways and spare the ones carrying prisoners. |
| Salt Pan | Lead the crew of a crashed plane across salt that hides people from the infrared camera. |
| Well Four | Cover the firefighters at a burning well that blinds the cameras. |
| Industrial Zone | Destroy the fuel tanks without killing the workers. |
| Station White | Hold two distant outposts on the ice. |
| The Crossing | Get the residents over the bridge and destroy it at the right moment. |

Missions unlock one after another. The briefing lists the conditions of each one. Killing too many civilians or friendlies yourself always means defeat.

## Getting started

You need Node.js 26.

```
npm install
npm run dev
```

The game runs at http://localhost:5173 and the map and mission editor at http://localhost:5173/editor.html.

| Command | What it does |
|---|---|
| `npm run dev` | development server with live preview and saving from the editor to the project |
| `npm run phone` | the same, but visible in the home network; the console prints the address for the phone |
| `npm run check` | checks maps, missions, texts and models |
| `npm run build` | builds the production version into `dist` |
| `npm run preview` | serves the built version from `dist` |
| `npm run assets` | builds `public/models.glb` from `src/config/assets.js` and the packs in `assets-src` |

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
| 25, 40, 105 mm gun | 1, 2, 3 | circles around FIRE |
| Camera | C | icon at the bottom left |
| White or black hot | T | icon at the bottom left |
| Track friendlies | F | icon at the bottom left |
| Pause | P or Esc | icon at the top left |

The aircraft flies an uneven oval around the target, and the sight moves with it, so the ground slides under the crosshair. Keep correcting your aim, and fire in short bursts, because recoil lifts the sight too. The sway is stronger in realistic mode and gentler on touch screens.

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

With GitHub: push the repository, choose "Add New Project" in Vercel and select the repository. Nothing needs to be set by hand. Every push to `main` goes to production, and other branches get preview addresses.

Without GitHub, from the project folder:

```
npx vercel
npx vercel --prod
```

The first command asks you to log in and gives a preview address, the second one deploys to production.

The editor works on Vercel too, but it cannot save to the project. You can still try a mission there and download it as a file.

On a phone you play in landscape, while the menu, briefing, pause and result also work in portrait. Turning the phone to portrait stops the game. On Android, turning the phone switches to full screen. On iPhone, add the page to the home screen (Share, Add to Home Screen) and start the game from there. Low quality is chosen automatically on touch screens, and you can change it in the settings.

## Documentation

- [Code map](docs/code-map.md): what is where and how it works together
- [Extending the game](docs/extending.md): how to add a map, mission, vehicle, model, goal or text

## Assets

The models come from the [Kenney](https://kenney.nl) packs under the CC0 licence: Car Kit, City Kit Industrial, Nature Kit and Watercraft Kit. A few simple ones are boxes described in `src/config/assets.js`. The source packs are not in the repository. To change the models, unpack them into `assets-src` as the paths in `src/config/assets.js` show.
