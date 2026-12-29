# Pileup

A crash-junction game. The simulation is written in [Blood](https://github.com/anomalyco/blood) and compiled to WebAssembly, and so are the sound effects. WebGPU draws it, so it needs Safari 26 (iOS or macOS) or a current Chrome or Edge; there is no fallback.

    pnpm dev                 # pack and serve the game on its own at http://localhost:8080
    pnpm build               # game/ -> dist/index.html + dist/assets/
    pnpm build:sim           # sim/, snd/ and gen/ -> game/*.wasm and the shared layouts, then the same (needs Blood 0.0.26 and wasm-ld)
    node test/bots.mjs 150   # headless bots: score spread and stability per scene
    node test/seeds.mjs 14 60 8   # try other layouts for road 8 and print the score spread of each
    node test/levels.mjs ladder 200   # how often bots reach each star on each road

The compiled `game/*.wasm`, `game/src/layout.js` and `game/src/wgsl/layout.wgsl` are committed, so you only need Blood when you change a `.blood` file. Phones only allow tilt over HTTPS.

| Path | What it does |
|---|---|
| `sim/physics.blood` | Rigid bodies, contacts, truck couplings, damage |
| `sim/boom.blood` | Fires, explosions, chain bonus, particles, debris |
| `sim/level.blood` | The three scene generators (red light, bridge out, rush hour) |
| `sim/town.blood` | The shape of the hills, what snaps (lamps, trees, signs, hydrants), what burns, and the property bill |
| `sim/game.blood` | Driving, traffic, slow motion, the blast, GPU buffers, exports |
| `sim/world.blood` | Shared memory layout, and vehicle mass/health/value/blast tuning (`spec`) |
| `sim/gpu.blood` | Structs that only the shaders share with the page: camera, models, particles |
| `snd/sounds.blood` | Every one-shot sound. The page renders them once, while the title is up (`CUES` in `game/src/audio.js`) |
| `gen/` | Build-time only: prints the shared layouts |
| `game/assets/` | Packed cars, skies, surfaces and explosion sheets (about 9.6 MB) |
| `tools/` | `cars.mjs` and `env.mjs` rebuild `game/assets/` from `tools/raw/`. The raw downloads (300 MB) are not in the repo; the in-game Credits link to every source |
| `game/src/levels.js` | The 15 roads: seed, traffic mix, sky, star targets. Also saved progress (browser copy plus the host's private per-user record) |
| `game/src/people.js` | Pedestrians: where they stand, how they react to a crash, drivers getting out. Drawing only, never in the simulation, and they never score |
| `sim/units.blood` | Police, fire engine and ambulance: when they set off, how they weave through the wreckage, where they park. A responder is an ordinary body with a seed of 2 or more; `gpu.js` picks its model from that |
| `cabin()` in `game/src/wgsl/car.wgsl`, `CAB` in `game/src/gpu.js` | People and seats inside vehicles, traced in the glass shader. `CAB` is the seat layout for each model |
| `game/src/city.js` | Building facades, shopfronts and the painted shop atlas |
| `game/src/blocks.js` | Trees, planting, murals, road signs and the building types (deco hotel, shed, strip mall, motel, house, garage, tower) |
| `game/src/district.js` | What stands along each street. `THEMES[seed % 4]` picks beach, downtown, arts or boulevard; `LOTS` and `SPAN` set the mix and lot widths |
| `game/src/hill.js` | The same hills for the renderer. Physics runs on a flat plane; `HILL.y(x, z)` lifts everything drawn |
| `game/src/rooms.js` | Painted rooms, furniture and people seen through windows (interior mapping, no geometry) |
| `game/src/gpu.js` | The WebGPU renderer |
| `game/src/wgsl/` | Shaders. `motes.wgsl` moves up to 131,072 sparks, embers, glass, soot, drops and paint chips on the graphics card; `motes_draw.wgsl` draws them |
| `game/src/` | Meshes, scenery, sound, input, camera and HUD |

## What comes from Blood

| Package | Used for |
|---|---|
| `math` | Vectors and rotations in the simulation |
| `abi` | Struct layouts. `gen/` prints every struct in `sim/world.blood` and `sim/gpu.blood` as WGSL, and `game/layout.mjs` turns that into the offsets in `game/src/layout.js`. Change a struct and run `pnpm build:sim`; nothing is synced by hand |
| `noise` | The 64-cube of random bytes behind rust, cracks, smoke and flames |
| `shader` | Hashes and noise helpers at the top of every WGSL shader |
| `audio`, `audio.sfx` | Crashes, blasts, glass, splats and chimes: struck metal and glass, a cinema drum, a room reverb and tape saturation |

Blood's `gpu` package only has a simulator behind it for now, not a browser, so the WebGPU calls themselves are JavaScript in `game/src/gpu.js`. Blood's own web UI does the same.

## Tuning

- **Difficulty:** vehicle values are in `spec` in `sim/world.blood`, blast damage and chain bonus in `sim/boom.blood`. Re-run the bots after changing either.
- **Roads:** `node test/levels.mjs 8 60` scores candidate seeds for each scene and traffic mix; put the ones you like in `LEVELS`. Three stars open the next road, so the third target is the gate: set it where the better of the two bots (`ladder 200` and `ladder 200 keen`) gets there in about a quarter of runs.
- **Driving:** bit 5 of `hold` in `pl_tick` is the accelerator. `input.gas` sets it while a finger is on the screen (or the up arrow is held). Setting `window.PILEUP_TEST = 1` before the page loads keeps it pressed for scripted runs.
- **Picture quality:** `TIERS` in `game/src/gpu.js`. Phones start at tier 3, desktops at 4. `RES` is the drawing resolution, set separately: `pace()` in `game/src/main.js` moves it down when frames run slow and back up when there is room. Frames are blended at full screen resolution, so a still view keeps sharpening. Safari 26 runs the whole shader for every sample of 4x smoothing (four times the cost), so `R3.folds()` counts at start-up and drops it there; the frame blending covers for it.
- **Particles:** `shower()` and `trail()` in `game/src/main.js` say how many of each kind a crash, a blast or a scrape throws. Sparks and embers thin out along the line from the camera to your car, so you can always see it.
- **Hills:** `World.shape` in `sim/town.blood`. The formula is repeated in `hill.js` (JS) and `common.wgsl`, so change all three together.
- **Controls after the crash:** hold the button, drag to aim, let go to throw the wreck (`THROW` in `sim/game.blood`). There is no steering once it lands.

- **Traffic after the crash:** nothing limits where the wreck can go; only friction and solid things stop it (`World.scrape`). Lanes keep refilling out of sight of the wreck for the whole run (`SIGHT` in `sim/game.blood`), and one driver in six ploughs into the wreckage late on.
- **Blood mode:** `gore()` in `game/src/main.js` switches it, `V.opt.x` in the shaders draws it. The simulation and the score are the same; a liter is $100. Pools are `R3.bleed` in `game/src/gpu.js`, up to 12, merging as they grow.

## Credits

Several car models are CC-BY. The in-game Credits panel (`#credits` in `game/index.src.html`) carries the required attribution, so keep it if you share the game.
