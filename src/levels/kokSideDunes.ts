import type { CourseBlueprint } from "../world/blueprint";

export const KOK_SIDE_DUNES: CourseBlueprint = {
  name: "Kok-Side Dunes",
  theme: "SAND",
  startX: 0,
  startY: 510,
  segments: [
    { type: "flat", id: "kokside-start", label: "THE COASTAL GRASS", length: 800, surfaceOverride: "grass" },
    {
      type: "sand",
      id: "kokside-first-dune",
      label: "THE FIRST DUNE",
      length: 1050,
      intensity: 0.65,
      profile: [{ distance: 300, rise: 10 }, { distance: 700, rise: -12 }, { distance: 1050, rise: 0 }],
    },
    { type: "flat", id: "kokside-grass-recovery", label: "FIRM GROUND RECOVERY", length: 700, surfaceOverride: "grass" },
    {
      type: "sand",
      id: "kokside-rolling-dune",
      label: "THE ROLLING DUNE",
      length: 1250,
      intensity: 0.68,
      profile: [{ distance: 340, rise: 22 }, { distance: 720, rise: -24 }, { distance: 1000, rise: -55 }, { distance: 1250, rise: -80 }],
    },
    { type: "downhill", id: "kokside-dune-descent", label: "THE GRASS RUN-OUT", length: 600, dropHeight: 80, surface: "grass" },
    {
      type: "sand",
      id: "kokside-steep-runup",
      label: "THE STEEP SAND RUN-UP",
      length: 900,
      intensity: 0.85,
      profile: [{ distance: 320, rise: -36 }, { distance: 650, rise: -98 }, { distance: 900, rise: -140 }],
    },
    { type: "stairs", id: "kokside-stairs", label: "THE SAND LADDER", length: 600, height: 140 },
    { type: "downhill", id: "kokside-descent", label: "THE COASTAL DESCENT", length: 1000, dropHeight: 280 },
    { type: "planks", id: "kokside-planks", count: 2, spacing: 260, height: 34, surfaceOverride: "grass" },
    { type: "flat", id: "kokside-finish", label: "THE BEACH SPRINT", length: 1200, surfaceOverride: "grass" },
  ],
  checkpoints: [
    { id: 1, distance: 0, label: "COASTAL START" },
    { id: 2, distance: 2550, label: "THE ROLLING DUNE" },
    { id: 3, distance: 4700, label: "THE SAND LADDER" },
  ],
};
