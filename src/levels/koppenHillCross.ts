import type { CourseBlueprint } from "../world/blueprint";

export const KOPPEN_HILL_CROSS: CourseBlueprint = {
  name: "Koppen-Hill Cross",
  theme: "MUD",
  startX: 0,
  startY: 520,
  segments: [
    { type: "flat", id: "koppen-start", label: "THE GRASS START", length: 950, surfaceOverride: "grass" },
    {
      type: "mud",
      id: "koppen-mud-approach",
      label: "THE LOWER MUD",
      length: 1150,
      intensity: 0.7,
      profile: [{ distance: 360, rise: 10 }, { distance: 760, rise: -8 }, { distance: 1150, rise: 0 }],
    },
    {
      type: "profile",
      id: "koppen-gravel-climb",
      label: "THE GRAVEL WALL",
      surface: "rock",
      length: 1200,
      rise: -180,
      profile: [{ distance: 350, rise: -44 }, { distance: 780, rise: -126 }],
    },
    { type: "stairs", id: "koppen-staircase", label: "THE LONG STAIRCASE", length: 1000, height: 260 },
    { type: "downhill", id: "koppen-recovery-descent", label: "THE LONG RECOVERY DESCENT", length: 1700, dropHeight: 440 },
    { type: "flat", id: "koppen-grass-recovery", label: "FAST MEADOW", length: 1200, surfaceOverride: "grass" },
    { type: "planks", id: "koppen-planks", count: 2, spacing: 300, height: 36, surfaceOverride: "grass" },
    {
      type: "mud",
      id: "koppen-final-corner",
      label: "THE LAST MUD CORNER",
      length: 900,
      intensity: 0.82,
      profile: [{ distance: 300, rise: 12 }, { distance: 620, rise: -6 }, { distance: 900, rise: 0 }],
    },
    { type: "flat", id: "koppen-finish", label: "THE SUMMIT SPRINT", length: 1200, surfaceOverride: "tarmac" },
  ],
  checkpoints: [
    { id: 1, distance: 0, label: "THE LOWER FIELD" },
    { id: 2, distance: 3300, label: "THE STAIRCASE" },
    { id: 3, distance: 6100, label: "THE GRASS DESCENT" },
  ],
};
