import type { CourseBlueprint } from "../world/blueprint";

export const ZON_HOVEN_BOWL: CourseBlueprint = {
  name: "Zon-Hoven Bowl",
  theme: "SAND",
  startX: 0,
  startY: 500,
  segments: [
    {
      type: "profile",
      id: "bowl-drop-in",
      label: "THE QUARRY DROP",
      surface: "hardpack",
      length: 650,
      rise: 0,
      profile: [{ distance: 300, rise: -120 }, { distance: 650, rise: -210 }],
    },
    {
      type: "sand",
      id: "bowl-first-sand",
      label: "THE BIG SAND BOWL",
      length: 2100,
      intensity: 0.96,
      profile: [{ distance: 620, rise: 22 }, { distance: 1280, rise: -8 }, { distance: 1770, rise: 18 }],
    },
    { type: "flyover", id: "bowl-flyover", rampLength: 310, height: 170, deckLength: 400 },
    {
      type: "sand",
      id: "bowl-climb",
      label: "THE UPHILL SAND TRAP",
      length: 1300,
      intensity: 0.78,
      profile: [{ distance: 420, rise: -55 }, { distance: 900, rise: -110 }],
    },
    { type: "stairs", id: "bowl-stairs", label: "THE SHORT CUT", length: 520, height: 104 },
    {
      type: "profile",
      id: "bowl-rollers",
      label: "QUARRY ROLLERS",
      surface: "rock",
      length: 1500,
      profile: [
        { distance: 260, rise: -55 },
        { distance: 510, rise: 50 },
        { distance: 800, rise: -42 },
        { distance: 1110, rise: 58 },
        { distance: 1320, rise: 8 },
      ],
    },
    {
      type: "profile",
      id: "bowl-sandy-finish",
      label: "THE FAST SANDY FINISH",
      surface: "hardpack",
      length: 1400,
      rise: 0,
    },
  ],
  checkpoints: [
    { id: 1, distance: 0, label: "DROP-IN" },
    { id: 2, distance: 3400, label: "OVER THE FLYOVER" },
    { id: 3, distance: 5590, label: "THE STAIRS" },
  ],
};
