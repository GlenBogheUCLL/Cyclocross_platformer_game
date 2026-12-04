# Instructions for AI Agents

## Project mission

Act as a senior game developer and software architect helping an IT student build a clean, modular, playable vertical slice/MVP of a 2D physics-based cyclocross platformer.

The project is currently at its starting point. Before implementing gameplay, inspect the repository and confirm the engine/framework choice: Godot 4 with GDScript, HTML5 Canvas with TypeScript and Matter.js, or Python with Pygame and Pymunk. Do not mix stacks or silently choose one. Once chosen, document it in the README and use it consistently.

## Engineering standards

- Keep changes focused on the request. Avoid unrelated refactors, dependencies, and abstractions.
- Prefer small, cohesive modules. Keep bike physics and movement, terrain/surfaces, rider states, course/obstacles, and UI responsibilities distinct where the chosen stack allows.
- Use clear names and straightforward control flow. Explain non-obvious physics math, tuning decisions, and design patterns with concise comments; do not comment self-explanatory code.
- Use the framework's established conventions and existing project patterns. Keep configuration and tunable gameplay values easy to find and adjust.
- Make invalid states and failures visible. Do not hide errors behind broad catches or silent fallbacks.
- Use placeholder geometric/procedural visuals so the MVP runs without external art assets.
- Preserve existing behavior unless a requested change intentionally alters it.
- Add focused tests for new or corrected behavior when the project's stack and test setup support them.
- Before finishing, run the smallest relevant test, build, or validation command available. Report what was run and any remaining limitation.

## Documentation is part of every change

- Update `README.md` in every change that alters the project's code, behavior, architecture, setup, controls, dependencies, or gameplay content.
- Keep the README accurate and useful to a student setting up and extending the project. Document the selected stack, how to run the game, controls, current MVP features, and relevant architecture as they become known.
- Do not add claims about features that have not been implemented or verified.
- For a documentation-only change, update the README when the change affects user-facing project guidance or decisions. A README-only edit does not need to trigger a redundant README edit.

## MVP gameplay goals

Implement these requirements as the project develops:

1. **Two-wheel bike:** Model a chassis/frame and separate front and rear wheels with basic suspension/spring behavior. Support mid-air pitch control so landing angle matters.
2. **Momentum:** Pedaling applies torque to the rear wheel, bounded by a maximum speed. Releasing the pedal coasts smoothly; downhill terrain can add speed. Include braking.
3. **Rider state machine:**
   - `RIDING`: fast on standard surfaces, affected by terrain drag, and able to bunny-hop with a small jump and cooldown/charge.
   - `RUNNING`: the rider carries the bike, moves slower on flat ground, avoids deep-mud bike drag, can sprint up steep run-ups, and can vault barriers. Mounting again while moving forward gives a small speed boost.
   - Prevent invalid or contradictory state transitions, and make the current state clear to the player.
4. **Surfaces and obstacles:**
   - Hardpack/grass: standard grip and rolling resistance.
   - Deep mud: strong bike drag; entering fast should preserve more momentum. Running is not slowed by mud drag.
   - Sand: moderate drag and a slight downward pull.
   - Wooden barriers: risky to bunny-hop (front-wheel collision can cause a stumble/crash), safely vaultable while running.
   - Stairs/steep run-up: too steep to pedal up, encouraging dismounting and running.
5. **Test course and HUD:** A roughly 60-second side-scrolling course with a start straight, wooden barriers, mud, steep run-up/stairs, technical downhill, and finish. Display elapsed/lap time, speed, surface, and rider state.

## Expected first playable slice

When asked to implement the MVP, provide a runnable project with a concise folder/file structure and setup/run instructions. Explain how the rider state machine and surface-friction system work, including how they can be extended (for example, for ghost replay or procedural track generation). Keep implementation and README documentation in sync.
