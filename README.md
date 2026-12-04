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

Build hop charge by holding the hop button, then release for a higher jump. Shift weight on the ground to set up a jump; leaning back at speed lifts the front wheel into a small wheelie. During a bunny-hop, lean back to lift the front wheel first, then forward to bring the rear wheel through. Use left/right pitch control in the air to improve the landing angle and earn style points. Hold Shift while pedaling for a stronger bike sprint: the rider stands farther out of the saddle, with a larger acceleration and top-speed boost. Sprinting uses stamina; after emptying it, recover to 25% before sprinting again. Hitting a barrier with a wheel can cause a crash; running lets you vault obstacles safely. Running ignores bike mud drag, and remounting above 13 km/h gives a 3 km/h boost.

The HUD stamina bar drains while pedaling, sprinting, running, or pushing uphill and refills when you ease off. Pedaling in sand or deep mud costs 2.75× the firm-ground pedaling stamina; running through those sections is slower to exhaust than grinding on the bike. Empty stamina sharply cuts bike torque in boggy terrain, while sprinting remains locked until stamina recovers to 25%.

## What is in the game

- A course selector with four distinct parody time trials: **Gavere-Mudburg** (deep Belgian mud), **Zon-Hoven Bowl** (quarry sand), **Val-di-Cold** (snow and ice), and **Night-Gem Cross** (fast floodlit hardpack). Each card shows its theme, difficulty, target time, and that course's saved personal best; change courses from the pause or finish screen.
- A Matter.js bike made from a stiff chassis and two independently colliding wheels. Hubs stay fixed to the frame; tire collisions provide the arcade-scale ground response without a bouncing suspension system.
- Momentum-based riding with surface-specific pedaling targets and rolling resistance: firm-ground cruising reaches 28–29 km/h, sprint attacks reach 42–45 km/h, and deep mud or sand settles to a 9 km/h riding cap. Entry speed carries into mud and sand, then continuous rolling resistance bleeds it away; carrying the bike runs at 12.5–13 km/h in these boggy sections and gives a clear dismount warning below 12 km/h. Other running surfaces target 13–16 km/h and sprint at up to 20 km/h. Slope gravity accelerates descents up to 55 km/h. Stairs have a smooth physics incline with separate square step visuals; the collision ramp reaches the final tread at the same height and position before the level landing. Runners climb them at a steady 10 km/h; bikes lose forward momentum uphill, while descending bikes get light wheel chatter. Braking, bunny-hops, ground weight shifts, wheelies, air pitch control, and slope-sensitive landings are supported.
- Snow uses a pale alpine palette and snowy mountain/pine scenery. Packed snow is tuned to about 80% effective grip; ice preserves momentum but reduces braking and makes full sprint torque spin the rear wheel, shown in the HUD.
- A stamina bar that drains while pedaling, sprinting, running, and climbing. Mud and sand pedaling costs 2.75× the firm-ground pedaling rate; running in those sections costs less stamina, and reaching zero sharply reduces bike torque there.
- A riding/running state switch with consistent jersey/shorts colors, an upright running pose with frame-height torso and legs, and the bike's matching frame and wheel geometry carried across the rider's shoulder. Running sprint, barrier vaults, and mud immunity are supported. Dismount with `E` to carry the bike up the stairs; its smooth ramp collider avoids snagging, while the rider holds a steady climbing pace.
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
    physicsConfig.ts        Shared movement, surface, jump, and stamina tuning
    themeConfig.ts          Mud, sand, snow, and night palettes and backgrounds
  entities/
    Bike.ts                 Matter.js bike assembly and bike movement physics
    Rider.ts                Riding/running state, running movement, and stamina
  levels/
    index.ts                Four-course registry and selector metadata
    gavereMudburg.ts        Deep-mud classic
    zonHovenBowl.ts         Sand-quarry course
    valDiCold.ts            Alpine snow and ice course
    nightGemCross.ts        Floodlit hardpack course
  world/
    CourseBuilder.ts        Builds terrain and validates segment seams
    blueprint.ts            Declarative course and segment types
    props/
      FlatSegment.ts        Flat terrain segments
      MudPit.ts              Intensity-scaled mud terrain
      SandPit.ts             Intensity-scaled sand terrain
      Stairs.ts               Smooth ramp collision and scaled tread visuals
      Planks.ts               Configurable wooden barriers
      Flyover.ts              Ramp, deck, and underlay geometry
      ProfileSegment.ts       General profiled terrain
  game/
    game.ts                 Race phases, input orchestration, scoring, and HUD updates
    input.ts                Keyboard and pointer/touch controls
    renderer.ts             Canvas scenery, course, bike, and rider rendering
    types.ts                Shared game, course, and surface types
    units.ts                Game-speed and km/h conversion
```

## Architecture notes

- **Race flow:** `Game` owns the course selector and race phases (`home`, `countdown`, `racing`, `paused`, `crashed`, and `finished`) and coordinates physics, input, scoring, and UI. Selecting a card builds a fresh `CourseBuilder` and bike/rider pair before the countdown. A crash can be recovered at the last checkpoint; the run clock continues and recovery adds five seconds.
- **Bike and rider:** `Bike` owns the Matter.js engine, chassis, wheels, and riding physics. `Rider` owns the `RIDING`/`RUNNING` state, runner body, sprint recovery lockout, and stamina drain. Dismounting stores the bike bodies outside collisions; mounting restores them at the runner's position.
- **Course building:** Each level exports a `CourseBlueprint`: an ordered array of prop entries plus checkpoint, collectible, and obstacle metadata. `CourseBuilder` invokes each prop at the current `(x, y)`, advances to its returned endpoint, and throws if adjoining terrain segments do not meet. Props return `{ segments, obstacles, endX, endY }`, so their outputs can be composed without gaps.
- **Reusable props:** `FlatSegment`, `MudPit`, `SandPit`, `Stairs`, `Planks`, and `Flyover` live in `world/props/`. Mud and sand intensity is in the range `0..1`; it scales grip, rolling retention, riding speed, and pedaling effort. Stairs keep a smooth collision ramp and scale their separate visual treads to the requested dimensions. Use a profiled segment with `surface: "ice"` to add an ice patch.
- **Physics tuning:** `config/physicsConfig.ts` centralizes movement, drag, jump, and stamina values. The surface table is shared by the physics and course builder; the game maps 45 world pixels to one meter and applies slope acceleration with `sin(slope)`.
- **Themes and course selection:** `config/themeConfig.ts` defines MUD, SAND, SNOW, and NIGHT_HARDPACK palettes and backgrounds. The selector loads entries from `levels/index.ts`; to add or remove a playable course, create a blueprint in `levels/` and register its metadata and blueprint in `COURSES`. `src/main.ts` passes that registry to `Game`.
- **Rendering:** Canvas draws the scenery, track, bike, and rider without external art. The HTML document owns accessible HUD/overlay controls and CSS adapts them to smaller screens.
- **Personal best:** The fastest completed time for each course is stored separately in this browser's `localStorage`; it is not uploaded.

See [AGENTS.md](./AGENTS.md) for the code standards and documentation requirements contributors and AI agents should follow.
