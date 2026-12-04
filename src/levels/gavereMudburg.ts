import type { CourseBlueprint } from "../world/blueprint";

export const GAVERE_MUDBURG: CourseBlueprint = {
  name: "Gavere-Mudburg",
  theme: "MUD",
  startX: 0,
  startY: 540,
  segments: [
    { type: "flat", id: "mudburg-start", label: "THE FAST START", length: 720 },
    {
      type: "mud",
      id: "mudburg-first-bog",
      label: "THE LONG BOG",
      length: 2200,
      intensity: 1,
      profile: [
        { distance: 500, rise: 14 },
        { distance: 1050, rise: -6 },
        { distance: 1640, rise: 18 },
      ],
    },
    { type: "stairs", id: "mudburg-stairs", label: "THE WALL OF STAIRS", length: 740, height: 184 },
    {
      type: "profile",
      id: "mudburg-downhill",
      label: "THE DOWNHILL RECOVERY",
      surface: "grass",
      length: 900,
      rise: -184,
      profile: [{ distance: 390, rise: -96 }, { distance: 650, rise: -142 }],
    },
    { type: "planks", id: "mudburg-double-planks", count: 2, spacing: 300, height: 38 },
    { type: "flat", id: "mudburg-plank-runout", length: 200 },
    {
      type: "mud",
      id: "mudburg-second-bog",
      label: "THE PEANUT-BUTTER PIT",
      length: 1850,
      intensity: 1,
      profile: [{ distance: 420, rise: 16 }, { distance: 980, rise: 4 }, { distance: 1460, rise: 24 }],
    },
    { type: "flat", id: "mudburg-finish", label: "THE LAST SPRINT", length: 1350 },
  ],
  checkpoints: [
    { id: 1, distance: 0, label: "START GATE" },
    { id: 2, distance: 2920, label: "THE STAIRS" },
    { id: 3, distance: 5140, label: "PLANKS" },
    { id: 4, distance: 7190, label: "FINAL BOG" },
  ],
};
