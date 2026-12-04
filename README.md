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

- A multi-section time-trial course: start straight, rolling meadow, a rideable raised wooden flyover, deep mud, sand pit, a stepped run-up, technical descent, forest line, and finish sprint.
- A Matter.js bike made from a stiff chassis and two independently colliding wheels. Hubs stay fixed to the frame; tire collisions provide the arcade-scale ground response without a bouncing suspension system.
- Momentum-based riding with surface-specific pedaling targets and rolling resistance: firm-ground cruising reaches 28–29 km/h, sprint attacks reach 42–45 km/h, and deep mud or sand settles to a 9 km/h riding cap. Entry speed carries into mud and sand, then continuous rolling resistance bleeds it away; carrying the bike runs at 12.5–13 km/h in these boggy sections and gives a clear dismount warning below 12 km/h. Other running surfaces target 13–16 km/h and sprint at up to 20 km/h. Slope gravity accelerates descents up to 55 km/h. Stairs have a smooth physics incline with separate square step visuals; the collision ramp reaches the final tread at the same height and position before the level landing. Runners climb them at a steady 10 km/h; bikes lose forward momentum uphill, while descending bikes get light wheel chatter. Braking, bunny-hops, ground weight shifts, wheelies, air pitch control, and slope-sensitive landings are supported.
- A stamina bar that drains while pedaling, sprinting, running, and climbing. Mud and sand pedaling costs 2.75× the firm-ground pedaling rate; running in those sections costs less stamina, and reaching zero sharply reduces bike torque there.
- A riding/running state switch with consistent jersey/shorts colors, an upright running pose with frame-height torso and legs, and the bike's matching frame and wheel geometry carried across the rider's shoulder. Running sprint, barrier vaults, and mud immunity are supported. Dismount with `E` to carry the bike up the stairs; its smooth ramp collider avoids snagging, while the rider holds a steady climbing pace.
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
- **Terrain and speed:** `Course` provides a piecewise-linear height/slope profile and surface lookup. The game maps 45 world pixels to one meter; each surface defines wheel grip, per-second rolling retention, and riding/running speed targets. Bike slope acceleration follows `sin(slope)`, while the renderer and HUD use the same course profile and speed conversion.
- **Rendering:** Canvas draws the scenery, track, bike, and rider without external art. The HTML document owns accessible HUD/overlay controls and CSS adapts them to smaller screens.
- **Personal best:** The fastest completed time is stored in this browser's `localStorage`; it is not uploaded.

See [AGENTS.md](./AGENTS.md) for the code standards and documentation requirements contributors and AI agents should follow.
