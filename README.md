# Mudline — Cyclocross Time Trial

Mudline is a browser-first, 2D arcade cyclocross game. Race a long side-scrolling course on a physics-driven two-wheel bike, hop wooden barriers, shoulder-carry the bike through difficult terrain, and chase a personal best. The art is drawn from geometric shapes at runtime; no art pack or 3D models are required.

## Tech stack

The game uses **HTML5 Canvas + TypeScript + Matter.js**, bundled with Vite. This keeps it easy to run in a browser and makes procedural 2D visuals and physics practical without a 3D asset pipeline.

## Run locally

Requirements: Node.js 20 or newer and npm.

```sh
npm install
npm run dev
```

Open the local URL printed by Vite. To verify a production build:

```sh
npm run build
npm run preview
```

## Deploy to GitHub Pages

The `Deploy to GitHub Pages` workflow publishes the site whenever changes are pushed to `main`, or when started manually from the repository's Actions tab. It enables GitHub Pages, builds the app with the repository URL base, and deploys the generated `dist/` artifact. The published site is available at [https://glenbogheucll.github.io/Cyclocross_platformer_game/](https://glenbogheucll.github.io/Cyclocross_platformer_game/).

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Pedal / run forward | `W` or `↑` | GO |
| Brake | `S` or `↓` | BRAKE |
| Bunny-hop / vault | Hold and release `Space` | Hold and release HOP |
| Shift weight / control pitch | `A` / `D` or `←` / `→` | LEAN ◀ / ▶ |
| Dismount / mount | `E` | BIKE |
| Sprint while pedaling or running | Hold `Shift` (pedal to sprint on the bike) | Hold GO to sprint while running |
| Pause / resume | `Esc` | Pause button |
| Recover after a crash | `R` | GET BACK UP |
| Restart a run | `R` while racing or paused | Restart button |

Build hop charge by holding the hop button, then release for a higher jump. Shift weight on the ground to set up a jump; leaning back at speed lifts the front wheel into a small wheelie. During a bunny-hop, lean back to lift the front wheel first, then forward to bring the rear wheel through. Use left/right pitch control in the air to improve the landing angle and earn style points. Hold Shift while pedaling for a stronger bike sprint: the rider stands farther out of the saddle, with a larger acceleration and top-speed boost. Hitting a barrier with a wheel can cause a crash; running lets you vault obstacles safely. Running ignores bike mud drag, and remounting above 13 km/h gives a 3 km/h boost.

Stamina is a sprint-only resource: only active sprinting (on the bike or running) drains stamina at 22/sec, while bunny-hops, normal jogging, mud, sand, stairs, and hills never drain stamina passively. When not sprinting, flat or gentle normal ground (`grass`, `hardpack`, `tarmac`, `snow`, `wood`, `rock`, `ice`) recovers +14/sec while pedaling or jogging normally and +20/sec while coasting or standing still; downhills steeper than 3° recover +22/sec. Recovery pauses at 0/sec on mud, sand, stairs, or uphill slopes steeper than 5°. Sprinting locks at zero until stamina regenerates to 15%.

## Weather

Choose **Dynamic / Recommended** or a manual weather preset on the course selector. Dynamic uses each course's signature conditions: Rain for Gavere-Mudburg, Dry for Zon-Hoven Bowl, Snowfall for Val-di-Cold, and Damp for Night-Gem Cross. Each course shows the active recommendation, and completed-time records are stored independently for every course/weather pair.

The five presets—Dry, Damp, Rain, Frost, and Snowfall—combine a subtle sky tint and particle effect with a per-surface modifier matrix. Each terrain entry scales bike speed caps, rolling drag, traction/braking grip, and stamina effort; weather also adjusts running speed on slick stairs. For example, Dry firms mud into faster baked dirt, Rain deepens bogs and makes wooden decks slippery, Frost turns mud and sand into fast frozen ground while icing grass and wood, and Snowfall adds powder drag to grass, hardpack, and snow. Stairs remain runnable in every preset. Their effective surface colors are tinted at runtime without changing the course's theme palette.

## What is in the game

- An eight-course selector with distinct parody time trials: **Gavere-Mudburg** (deep mud), **Zon-Hoven Bowl** (quarry sand), **Val-di-Cold** (snow and ice), **Night-Gem Cross** (floodlit hardpack), **Koppen-Hill Cross** (climb and staircase), **Kok-Side Dunes** (coastal sand), **Beringen Mine-Cross** (slag heaps), and **Hof-Stade Beach** (lakeside sand). Each card shows its theme, difficulty, specialty, target time, and saved personal best; change courses from the pause or finish screen.
- **Endless Cross Tour:** stream-generated 1 km (`1000m`) biomes rotate across five distinct presets—Flemish Mud Classic (`MUD`/`RAIN`), Coastal Sand Dunes (`SAND`/`DRY`), Alpine Snow Pass (`SNOW`/`SNOWFALL`), Frosted Quarry (`HARDPACK`/`FROST`), and Night Floodlight Circuit (`NIGHT_HARDPACK`/`DAMP`)—never repeating the same biome consecutively. Terrain is generated in rolling chunks (`2500px` look-ahead, `1500px` behind-camera cleanup) alternating firm approach flats (`350–550px` before pits, `250–450px` before other obstacles) with weighted `MudPit` (`700–1350px`), `SandPit` (`700–1350px`), `Planks`, `Stairs`, `Flyover`, roller, and straight segments. An elevation safety rule inserts a `DownhillSegment` whenever climbs push the track more than `150px` above baseline. Each 1 km boundary spawns a Biome Checkpoint Arch with weather icon and time bonus, updating the player's active theme, weather physics, and HUD notification banner while smoothly crossfading sky, parallax, and weather particles as existing segments retain their generated biome colors.
- Endless chunks can also spawn **Beer-Throwing Fans** trackside, more often in muddy/floodlit biomes and later sectors. A fan warns when approached, throws a visible arcing cup, and leaves a short-lived 180px foamy slick. Grounded riding through it reduces grip and rolling retention and spins the rear wheel under hard pedaling; sprinting past before it lands or bunny-hopping over it avoids the traction penalty. A direct cup hit plays a synthesized crowd cheer and briefly tints the screen edges.
- Endless runs start with a 35-second Broom Wagon buffer. At the 30 km/h pace target it drains at 0.06 seconds per game second, rising up to 0.45 as bike speed drops; riding below 12 km/h in mud or sand, or stalling, drains at 1.4 per second. Forward running drains only 0.08 per second, including in bogs, while standing still on foot uses 1.4 per second. Biome checkpoints every 1 km add 18 down to 14 seconds. Plank collisions and severe landing mistakes end the run. The HUD tracks distance and remaining buffer; the summary saves best distance and awards 10 Cross Coins per completed 0.1 km plus 25 per biome cleared. Balance and best distance persist in this browser for a future customization shop.
- A Matter.js bike made from a stiff chassis and two independently colliding wheels. Hubs stay fixed to the frame; tire collisions provide the arcade-scale ground response without a bouncing suspension system.
- Momentum-based riding with surface-specific pedaling targets and rolling resistance: firm-ground cruising reaches 28–32 km/h, sprint attacks reach 42–48 km/h, and deep mud or sand settles to a 9 km/h riding cap. Entry speed carries into mud and sand, then continuous rolling resistance bleeds it away; carrying the bike runs at 12.5–13 km/h in those boggy sections. Snow has about 80% effective grip, while ice reduces braking and causes rear-wheel spin under full sprint torque. Slope gravity accelerates descents up to 55 km/h. Stairs have a smooth physics incline with separate square step visuals; stair climbs are balanced by parametric downhill sections. Vertical camera tracking keeps the rider framed on elevation changes, and every registered course is checked to finish within 12 pixels of its start elevation.
- Snow uses a pale alpine palette and snowy mountain/pine scenery. Packed snow is tuned to about 80% effective grip; ice preserves momentum but reduces braking and makes full sprint torque spin the rear wheel, shown in the HUD.
- A tactical stamina bar that only drains during active sprints (22/sec) and pauses recovery at 0/sec on mud, sand, stairs, and steep uphill slopes (> 5°), while recovering on normal flat ground (+14/sec pedaling/jogging, +20/sec coasting) and downhills (+22/sec). Reaching zero locks sprint until stamina recovers to 15%.
- Rider and bike customization from one two-tab panel on the course selector. Rider kits include basic/champion jerseys, bib shorts, helmet, and glasses; bike kits include frame colors and champion paint, rim/tire presets, and bar tape/saddle colors. Preview both together on-bike or carrying the bike, randomize the active tab, and save the complete setup between sessions.
- A riding/running state switch with customizable jersey stripes/emblems, shorts, helmet, and glasses rendered in both poses, an upright running pose with frame-height torso and legs, and the bike's matching frame and wheel geometry carried across the rider's shoulder. Running sprint, barrier vaults, and mud immunity are supported. Dismount with `E` to carry the bike up the stairs; its smooth ramp collider avoids snagging, while the rider holds a steady climbing pace.
- A tall, suspended wooden flyover over a grassy lower ground, built into the terrain collision profile so the bike can ride up to its elevated plank deck and descend the other side.
- Obstacles, collectible line tokens, checkpoint recovery with a time penalty, style scoring, streaks, a progress display, and a locally stored personal best.
- Responsive keyboard and touch controls; all course visuals are procedural Canvas drawing.

## Structure

```text
index.html                  Game shell, HUD, overlays, and touch controls
src/
  main.ts                   Browser entry point; starts the registered course menu
  styles.css                Responsive interface and visual styling
  config/
    customizationConfig.ts Rider/bike palettes, champion kits, and saved setup data
    physicsConfig.ts        Shared movement, surface, jump, and stamina tuning
    themeConfig.ts          Mud, sand, snow, and night palettes and backgrounds
    weatherConfig.ts        Five weather presets and per-surface physics/visual modifiers
  entities/
    Bike.ts                 Matter.js bike assembly and bike movement physics
    Rider.ts                Riding/running state, running movement, and stamina
  levels/
    index.ts                Eight-course registry, recommendations, and selector metadata
    gavereMudburg.ts        Deep-mud classic
    zonHovenBowl.ts         Sand-quarry course
    valDiCold.ts            Alpine snow and ice course
    nightGemCross.ts        Floodlit hardpack course
    koppenHillCross.ts      Gravel climb and staircase
    kokSideDunes.ts         Rolling coastal dunes
    beringenMineCross.ts    Slag heaps and flyovers
    hofStadeBeach.ts        Park woods and beach sand
  world/
    CourseBuilder.ts        Builds terrain, streams sectors, and validates seams
    EndlessGenerator.ts     Generates biome sectors and scales endless difficulty
    blueprint.ts            Declarative course and segment types
    props/
      BeerTossHazard.ts     Mutable fan-warning, cup-flight, and beer-puddle event
      FlatSegment.ts        Flat terrain segments
      DownhillSegment.ts    Parametric elevation recovery descent
      MudPit.ts              Intensity-scaled mud terrain
      SandPit.ts             Intensity-scaled sand terrain
      Stairs.ts               Smooth ramp collision and scaled tread visuals
      Planks.ts               Configurable wooden barriers
      Flyover.ts              Ramp, deck, and underlay geometry
      ProfileSegment.ts       General profiled terrain
  game/
    game.ts                 Race phases, input orchestration, scoring, HUD, and customization UI
    input.ts                Keyboard and pointer/touch controls
    renderer.ts             Canvas scenery, course, bike, rider, and kit preview rendering
    CrowdAudio.ts           Synthesized crowd cheer for a direct beer-cup hit
    types.ts                Shared game, course, and surface types
    units.ts                Game-speed and km/h conversion
```

## Architecture notes

- **Race flow:** `Game` owns the course selector and race phases (`home`, `countdown`, `racing`, `paused`, `crashed`, and `finished`) and coordinates physics, input, scoring, and UI. Selecting a card builds a fresh `CourseBuilder` and bike/rider pair before the countdown. A crash can be recovered at the last checkpoint; the run clock continues and recovery adds five seconds.
- **Bike and rider:** `Bike` owns the Matter.js engine, chassis, wheels, and riding physics. `Rider` owns the `RIDING`/`RUNNING` state, runner body, sprint recovery lockout, and stamina drain. Dismounting stores the bike bodies outside collisions; mounting restores them at the runner's position.
- **Rider and bike kit:** `config/customizationConfig.ts` defines rider palettes, champion jerseys, frame paint, wheel/tire sets, and cockpit colors. The course-selector panel keeps the live preview visible across its Rider and Bike tabs; saving stores validated customization IDs in `localStorage`. Existing rider-only saves are migrated with the default bike setup, and `Renderer` applies the saved colors to both riding and carrying-bike visuals.
- **Course building:** Each level exports a `CourseBlueprint`: an ordered array of prop entries plus checkpoint, collectible, and obstacle metadata. `CourseBuilder` invokes each prop at the current `(x, y)`, advances to its returned endpoint, throws if adjoining terrain segments do not meet, and rejects a finish elevation more than 12 pixels from the start. Props return `{ segments, obstacles, endX, endY }`, so their outputs compose without gaps.
- **Endless tour:** `EndlessGenerator` defines `BIOME_LENGTH_METERS = 1000` (`45,000px` at `45 px/m`) and resolves biomes deterministically by coordinate index (`biomeIndexForX` / `getActiveBiome`), keeping generation biome separate from the player's active biome. It streams rolling obstacle chunks `2500px` ahead of the camera while `CourseBuilder` removes passed terrain bodies `1500px` behind it. Each chunk alternates a recovery `FlatSegment` (`350–550px` before pits, `250–450px` otherwise) with a biome-weighted prop (`MudPit` and `SandPit` at `700–1350px`, `Planks`, `Stairs`, `Flyover`, rollers, or fast straights) and triggers a `DownhillSegment` whenever cumulative elevation climbs above `-150px`. Chunks may also carry `BeerTossHazard` events at a minimum spacing of `1700px`; muddy/floodlit biomes and later sectors increase their spawn chance. `Game` advances the 0.6-second warning, parabolic throw, and 1.5-second puddle lifecycle; puddles apply temporary low tire grip and rolling retention only while the bike is grounded, so hopping clears the penalty. A direct cup hit triggers the 1.5-second edge splash and `CrowdAudio` cheer. At each 1 km boundary, `EndlessGenerator` levels back to baseline and spawns a 1 km Checkpoint Arch; as the player crosses each 1 km mark, `Game` updates active theme/weather and triggers a HUD banner, `Renderer` crossfades the sky, parallax ridges, and weather particles over 2 seconds while keeping generated terrain zones in their own biome colors, and `CourseBuilder.surfaceAt()` applies the new weather physics modifiers. The Broom Wagon uses a pace-sensitive buffer with light drain while riding fast or running and rapid drain when stalled or bogged down on the bike.
- **Endless rewards:** `mudline:endless-best-km:v1` stores the longest tour and `mudline:cross-coins:v1` stores Cross Coins. Coins are awarded on elimination at 10 per completed 0.1 km plus 25 for each sector checkpoint crossed; these values provide persistence for a future shop but do not yet unlock items.
- **Reusable props and events:** Terrain props such as `FlatSegment`, `DownhillSegment`, `MudPit`, `SandPit`, `Stairs`, `Planks`, and `Flyover` live in `world/props/`; `BeerTossHazard` models the timed fan, flying cup, and temporary puddle event for Endless Tour chunks. Mud and sand intensity is in the range `0..1`; it scales grip, rolling retention, riding speed, and effort. `DownhillSegment` returns to the baseline after a climb; stairs keep a smooth collision ramp and scale separate visual treads. Use a profiled segment with `surface: "ice"` to add an ice patch.
- **Physics tuning:** `config/physicsConfig.ts` centralizes movement, drag, jump, and stamina values. The surface table is shared by the physics and course builder; the game maps 45 world pixels to one meter and applies slope acceleration with `sin(slope)`.
- **Themes, weather, and course selection:** `config/themeConfig.ts` defines the course palettes/backgrounds, while `config/weatherConfig.ts` defines DRY, DAMP, RAIN, FROST, and SNOWFALL. `CourseBuilder.surfaceAt()` combines the base terrain, course theme, and selected weather into one effective surface used by wheel physics, runner traction/speed, stamina, and ground colliders. Add `recommendedWeather` when registering a course in `levels/index.ts`; the selector's Dynamic option then follows that recommendation, while manual choices apply to any course.
- **Rendering:** Canvas draws the scenery, track, bike, and rider without external art. The HTML document owns accessible HUD/overlay controls and CSS adapts them to smaller screens.
- **Personal best:** The fastest completed time for each course and weather combination is stored separately in this browser's `localStorage`; it is not uploaded.

See [AGENTS.md](./AGENTS.md) for the code standards and documentation requirements contributors and AI agents should follow.
