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

Build hop charge by holding the hop button, then release for a higher jump. Shift weight on the ground to set up a jump; leaning back at speed lifts the front wheel into a small wheelie. During a bunny-hop, lean back to lift the front wheel first, then forward to bring the rear wheel through. Use left/right pitch control in the air to improve the landing angle and earn style points. Hold Shift while pedaling for a stronger bike sprint: the rider stands farther out of the saddle, with a larger acceleration and top-speed boost. Hitting a barrier with a wheel can cause a crash; running lets you vault obstacles safely. Running ignores mud drag, and remounting with forward momentum gives a small speed boost.

The HUD stamina bar drains while sprinting or pushing uphill and refills when you ease off. Sand and deep mud increase stamina use; after reaching zero, sprinting stays locked until stamina recovers to 25%.

## What is in the game

- A multi-section time-trial course: start straight, rolling meadow, a rideable raised wooden flyover, deep mud, sand pit, a stepped run-up, technical descent, forest line, and finish sprint.
- A Matter.js bike made from a stiff chassis and two independently colliding wheels. Hubs stay fixed to the frame; tire collisions provide the arcade-scale ground response without a bouncing suspension system.
- Momentum-based pedaling and coasting, with rider feet following the rotating pedals, braking, surface-specific grip and drag, bunny-hops, ground weight shifts and wheelies, air pitch control, and slope-sensitive landings. Holding Shift while pedaling adds a stronger out-of-saddle sprint.
- A stamina bar that limits sprinting, charges extra effort while climbing, and drains faster during exertion on sand or in deep mud.
- A riding/running state switch with consistent jersey/shorts colors, an upright running pose with frame-height torso and legs, and the bike's matching frame and wheel geometry carried across the rider's shoulder. Running sprint, barrier vaults, and mud immunity are supported. Pedaling is disabled on the stepped run-up, so dismount with `E` and run the bike up the stairs.
- A tall, suspended wooden flyover over a grassy lower ground, built into the terrain collision profile so the bike can ride up to its elevated plank deck and descend the other side.
- Obstacles, collectible line tokens, checkpoint recovery with a time penalty, style scoring, streaks, a progress display, and a locally stored personal best.
- Responsive keyboard and touch controls; all course visuals are procedural Canvas drawing.

## Structure

```text
index.html                  Game shell, HUD, overlays, and touch controls
src/
  main.ts                   Browser entry point
  styles.css                Responsive interface and visual styling
  game/
    course.ts               Terrain profile, surfaces, obstacles, and checkpoints
    game.ts                 Race phases, input orchestration, scoring, and HUD updates
    input.ts                Keyboard and pointer/touch controls
    physics.ts              Matter.js bike assembly, riding, and running
    renderer.ts             Canvas scenery, course, bike, and rider rendering
    types.ts                Shared game and course types
```

## Architecture notes

- **Race flow:** `Game` owns the race phases (`home`, `countdown`, `racing`, `paused`, `crashed`, and `finished`) and coordinates physics, input, scoring, and UI. A crash can be recovered at the last checkpoint; the run clock continues and recovery adds five seconds.
- **Rider state:** `BikePhysics` switches between the bike assembly and a running rider body. Dismounting stores the bike bodies outside collisions; mounting restores them at the runner's position. This keeps running movement separate from bike handling.
- **Bike structure:** Front and rear wheel hubs are locked to the chassis with rigid constraints. The frame does not bounce independently on suspension; the round tire colliders still roll against terrain and let the complete bike tilt or rise over course features.
- **Terrain and grip:** `Course` provides a piecewise-linear height/slope profile and surface lookup. Each surface defines wheel grip, rolling drag, and a pedaling limit. The physics step applies those properties while the renderer uses the same course data for color and detail.
- **Rendering:** Canvas draws the scenery, track, bike, and rider without external art. The HTML document owns accessible HUD/overlay controls and CSS adapts them to smaller screens.
- **Personal best:** The fastest completed time is stored in this browser's `localStorage`; it is not uploaded.

See [AGENTS.md](./AGENTS.md) for the code standards and documentation requirements contributors and AI agents should follow.
