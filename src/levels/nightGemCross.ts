import type { CourseBlueprint } from "../world/blueprint";

export const NIGHT_GEM_CROSS: CourseBlueprint = {
  name: "Night-Gem Cross",
  theme: "NIGHT_HARDPACK",
  startX: 0,
  startY: 540,
  segments: [
    { type: "flat", id: "night-start", label: "LIGHTS OUT, FULL GAS", length: 1000 },
    { type: "planks", id: "night-first-planks", count: 2, spacing: 240, height: 32 },
    { type: "planks", id: "night-second-planks", count: 2, spacing: 300, height: 38 },
    { type: "flyover", id: "night-flyover-one", rampLength: 260, height: 90, deckLength: 320 },
    { type: "flyover", id: "night-flyover-two", rampLength: 300, height: 110, deckLength: 350 },
    {
      type: "mud",
      id: "night-shallow-mud",
      label: "THE LATE-NIGHT MUD",
      length: 720,
      intensity: 0.28,
      profile: [{ distance: 280, rise: 8 }, { distance: 530, rise: -4 }],
    },
    { type: "stairs", id: "night-quick-stairs", label: "THE QUICK DISMOUNT", length: 420, height: 78 },
    { type: "flat", id: "night-finish", label: "THE FLOODLIT SPRINT", length: 1800 },
  ],
  checkpoints: [
    { id: 1, distance: 0, label: "LIGHTS GO GREEN" },
    { id: 2, distance: 2080, label: "PLANKS CLEARED" },
    { id: 3, distance: 4590, label: "THE MUD" },
  ],
};
