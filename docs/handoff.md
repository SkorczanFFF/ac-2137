# Handoff

Notes for continuing this work on another computer. Delete this file, and decide about `tools/simulate.mjs` and `tools/study.mjs`, before the branch goes to `main`.

## Where things stand

- `main` is pushed and holds the living flight (oval orbit, swaying sight, recoil), the logo, the new mission cards and the English docs.
- `feat/arriving-waves` starts from `main` and has:
  1. a finished change: the escort ends at once when no enemy is left, and the squad on The Pass moves at 2.8 m/s instead of 2;
  2. work in progress: waves that arrive by truck or step out of buildings. The mechanic works in a smoke test, but **no mission uses it yet**;
  3. this file and the two simulation tools.
- `npm run check` and the build pass.

## How the owner wants to work

- Reply in Polish. Code, commits and documentation are in English.
- No comments in code, one source of truth, the simplest working solution, no overengineering. Keep the documentation in line with the code.
- Commits: Conventional Commits, author from the local git config (use the same name and address as in the existing commits), no `Co-Authored-By` and no mention of an assistant. Fix your own bugs with fixups while the branch is not on `main`.
- Never push, merge into `main` or deploy without being asked. The push of this branch was asked for.
- One visible browser window through Claude in Chrome. No hidden browsers and no extra windows.
- The game has to work on phones (tested on a Poco X5 5G over Wi-Fi with `npm run phone`).
- New downloads need permission first.

## The problem being solved

The owner hunts: they look for hidden enemies ahead of the squad and kill them early. On The Pass everyone was dead at 30% of the route and the rest was an empty walk. Simulated hunters showed the same on other maps, because every wave stands on the map from the first second (measured before the work in progress, 5 games each, `good` player):

| Mission | Everyone dead after | Mission ended after | Nothing to shoot at |
|---|---|---|---|
| The Pass | 164 s | 164 s | 0 s |
| The Harbour | 202 s | 590 s | 388 s |
| Backwater | 297 s | 297 s | 77 s |
| Salt Pan | 147 s | 147 s | 0 s |
| Well Four | 190 s | 410 s | 220 s |
| Industrial Zone | not needed | 138 s | 0 s |
| Station White | 180 s | 400 s | 220 s |
| The Crossing | 285 s in one game | 310 s | 182 s |

The Crossing was won once in five games, because the simulated player handles the bridge badly. Do not read balance from it.

Decisions made by the owner:

- **Waves should arrive, and in a sensible way**: by transport, out of buildings and so on. Reinforcements should come too, where possible.
- **The Pass should take a good player about 2 to 3 minutes.** They still find it long, so speed the squad up more or measure the goal differently.
- Test players must hunt too. The older simulated players were too weak to show the problem.

## What the work in progress does

- A group in a mission file can have `"arrival": "truck"` or `"arrival": "building"` (list in `src/config/tactics.js`). It needs `"order": "advance"` and a `when`.
- `truck`: `at` is where the truck starts and `road` is its road, which must run towards the target. The truck starts at `when`, and the squad gets out 200 m from the nearest foe, 60 m from the objective, or when something blocks the road. Destroying the truck kills everyone inside. `transports` in `src/config/vehicles.js` picks the vehicle by side, so a friendly group arrives in a friendly truck.
- `building`: the squad waits in the shelter nearest to `at` and steps out one by one. Destroying the building kills them. They cannot be seen before that.
- `state.rush`: while no enemy is active, the clock for `time` triggers runs faster (`tactics.rush`), so the next wave and its radio message come sooner. The countdown and the ferry keep real time.
- Evacuation, defence and escort are won when at most 5% of the armed enemies are left (`tactics.beaten`), so one hidden straggler does not hold the mission up.
- Code: `src/units/arrivals.js`, `haul` in `vehicles.js`, `advance` in `squads.js`, `wreck` in `battle.js`, `enemy` in `goals.js`.

Smoke test on Station White: a truck dropped 6 people about 140 m from the defenders, and 6 people came out of the workshop 116 m from them.

## Next steps

1. **Validator and editor.** Add `arrival` to the group shape in `src/editor/validate.js`. Report a wrong order, a truck without a road and a map without a shelter. Add a choice field in `src/editor/panel.js`, clear it in `setOrder`, add texts to both editor files and check them in `tools/check.mjs`.
2. **Mission data.** Planned, not done:

   | Mission | Smaller `area` | Trucks | Buildings | Friendly reinforcements |
   |---|---|---|---|---|
   | `port` | 1000 to 700 | `north`, `west` | houses in the north and east of the town | `north`, about 200 s |
   | `well` | 720 to 620 | `west`, `north`, `smoke` | none; the southern group walks in from outside the area | `west`, about 170 s |
   | `station` | 900 to 680 | all four roads | workshop at -300/-118, depot at 424/-150 | `south`, about 150 s |
   | `works` | 620 stays | `avenue` from the west, `north` | depots at -170/-388 and 172/385, halls in the east | none |
   | `crossing` | 330 stays | `gorge` and `river`, replacing the groups of three that stand by the river | none | none |

   - Start trucks and pickups at least 150 m outside `area`, so they cannot be shot while waiting. Keep trucks on one road 45 m apart.
   - Keep the first wave of each mission on the map, so there is something to do at once.
   - Move `when` so that contact happens at the same time as before: people walk 2.9 m/s, trucks drive 8 m/s and pickups 9 m/s.
   - Roads are driven in the order of their points. In `works` no road leads in from the east or the south.
   - Add a radio message about friendly reinforcements in both languages.
   - `delta`, `pass` and `saltpan` keep their hidden ambushes. Finding them is the point of those missions.
3. **The Pass.** Try `pace` 3.4 to 4. `tactics.pace.limp` is 2.4 m/s and the whole squad waits for the wounded, so raise it as well. An earlier run at 3.4 with a limp of 3.8 won as often as before.
4. **Balance.** Compare hunters (`good`, `ace`) and weak players (`slow`, `novice`) before and after. The faster clock and the early end already change The Harbour, Well Four, Station White, Backwater and The Crossing, and that has not been measured.
5. Describe arrivals in `docs/code-map.md` and `docs/extending.md`, look at the waves in the browser on a computer and a phone, and review the branch.

## Simulation

```
HUNT=1 node tools/study.mjs port,well good,ace 5
node tools/study.mjs pass slow,novice 8
node tools/simulate.mjs pass good arcade desktop verbose
```

- `HUNT=1` makes the player shoot hidden enemies too, like the owner does. In PowerShell set it with `$env:HUNT = '1'`.
- Players from weakest to strongest: `novice`, `slow`, `fair`, `good`, `ace`, and `none` for no player. `good` with `HUNT` clears The Pass about as fast as the owner.
- `SIM_ROOT` points at another copy of the project, for comparing versions. `SIM_BRIDGE` is the second at which the player blows up the bridge.
- It runs the real game code without graphics, so it says nothing about looks, frame rate or how aiming feels.

## Open questions for the owner

- Is the sway of the sight right on the phone? `sway` in `src/config/modes.js` changes it.
- Should F (track friendlies) also sway a little? Now it holds the sight still.
- How long should craters stay warm, and should soldiers use them as cover?
