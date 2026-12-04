import type { CourseBlueprint } from "../world/blueprint";

export const NIGHT_GEM_CROSS: CourseBlueprint = {
  name: "Night-Gem Cross",
  theme: "NIGHT_HARDPACK",
  startX: 0,
  startY: 540,
  segments: [
    { type: "flat", id: "night-start", label: "LIGHTS OUT, FULL GAS", length: 950, surfaceOverride: "tarmac" },
    { type: "planks", id: "night-first-planks", count: 2, spacing: 240, height: 32 },
    { type: "planks", id: "night-second-planks", count: 2, spacing: 270, height: 38 },
    { type: "flyover", id: "night-flyover-one", rampLength: 240, height: 90, deckLength: 340 },
    { type: "flyover", id: "night-flyover-two", rampLength: 280, height: 110, deckLength: 360 },
    {
      type: "mud",
      id: "night-shallow-mud",
      label: "THE LATE-NIGHT MUD",
      length: 700,
      intensity: 0.28,
      profile: [{ distance: 280, rise: 8 }, { distance: 530, rise: -4 }, { distance: 700, rise: 0 }],
    },
    { type: "stairs", id: "night-quick-stairs", label: "THE QUICK DISMOUNT", length: 420, height: 80 },
    { type: "downhill", id: "night-stair-exit", label: "THE FLOODLIT RUN-OUT", length: 650, dropHeight: 80 },
    { type: "flat", id: "night-finish", label: "THE FLOODLIT SPRINT", length: 1800, surfaceOverride: "tarmac" },
  ],
  checkpoints: [
    { id: 1, distance: 0, label: "LIGHTS GO GREEN" },
    { id: 2, distance: 2210, label: "PLANKS CLEARED" },
    { id: 3, distance: 4830, label: "THE MUD" },
  ],
};
