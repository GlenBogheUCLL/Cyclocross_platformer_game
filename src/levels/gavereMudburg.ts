import type { CourseBlueprint } from "../world/blueprint";

export const GAVERE_MUDBURG: CourseBlueprint = {
  name: "Gavere-Mudburg",
  theme: "MUD",
  startX: 0,
  startY: 540,
  segments: [
    { type: "flat", id: "mudburg-start", label: "THE GRASS START", length: 700, surfaceOverride: "grass" },
    {
      type: "profile",
      id: "mudburg-rollers",
      label: "THE MEADOW ROLLERS",
      surface: "grass",
      length: 650,
      profile: [{ distance: 250, rise: -28 }, { distance: 450, rise: 16 }, { distance: 650, rise: 0 }],
    },
    {
      type: "mud",
      id: "mudburg-first-bog",
      label: "THE LONG BOG",
      length: 1850,
      intensity: 1,
      profile: [{ distance: 450, rise: 12 }, { distance: 920, rise: -8 }, { distance: 1400, rise: 18 }, { distance: 1850, rise: 0 }],
    },
    { type: "stairs", id: "mudburg-stairs", label: "THE WALL OF STAIRS", length: 720, height: 180 },
    { type: "downhill", id: "mudburg-recovery-descent", label: "THE RECOVERY DESCENT", length: 1000, dropHeight: 180 },
    { type: "flat", id: "mudburg-grass-recovery", label: "FAST GRASS", length: 950, surfaceOverride: "grass" },
    { type: "planks", id: "mudburg-double-planks", count: 2, spacing: 280, height: 36, surfaceOverride: "grass" },
    {
      type: "mud",
      id: "mudburg-second-bog",
      label: "THE PEANUT-BUTTER PIT",
      length: 1650,
      intensity: 1,
      profile: [{ distance: 400, rise: 18 }, { distance: 850, rise: -10 }, { distance: 1300, rise: 15 }, { distance: 1650, rise: 0 }],
    },
    { type: "flat", id: "mudburg-finish", label: "THE LAST SPRINT", length: 1450, surfaceOverride: "tarmac" },
  ],
  checkpoints: [
    { id: 1, distance: 0, label: "START GATE" },
    { id: 2, distance: 3200, label: "THE STAIRS" },
    { id: 3, distance: 5870, label: "PLANKS" },
    { id: 4, distance: 7520, label: "FINAL BOG" },
  ],
};
