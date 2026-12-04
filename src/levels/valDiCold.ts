import type { CourseBlueprint } from "../world/blueprint";

export const VAL_DI_COLD: CourseBlueprint = {
  name: "Val-di-Cold",
  theme: "SNOW",
  startX: 0,
  startY: 520,
  segments: [
    {
      type: "profile",
      id: "cold-snow-straight",
      label: "THE FROZEN STRAIGHT",
      surface: "snow",
      length: 950,
      profile: [{ distance: 450, rise: -12 }, { distance: 950, rise: 0 }],
    },
    { type: "flyover", id: "cold-alpine-flyover", rampLength: 300, height: 185, deckLength: 360 },
    { type: "planks", id: "cold-snow-planks", count: 2, spacing: 300, height: 34, surfaceOverride: "snow" },
    {
      type: "profile",
      id: "cold-ice-section",
      label: "THE BLUE ICE",
      surface: "ice",
      length: 1400,
      profile: [{ distance: 350, rise: 18 }, { distance: 700, rise: -22 }, { distance: 1000, rise: 20 }, { distance: 1400, rise: 0 }],
    },
    { type: "stairs", id: "cold-medium-stairs", label: "THE ALPINE STEPS", length: 1050, height: 200 },
    { type: "downhill", id: "cold-sweeping-descent", label: "THE LONG WAY DOWN", length: 1500, dropHeight: 200, surface: "snow" },
    {
      type: "profile",
      id: "cold-finish",
      label: "THE FROST LINE",
      surface: "snow",
      length: 1600,
      rise: 0,
      profile: [{ distance: 480, rise: 18 }, { distance: 980, rise: -8 }, { distance: 1280, rise: 12 }],
    },
  ],
  checkpoints: [
    { id: 1, distance: 0, label: "ALPINE START" },
    { id: 2, distance: 2710, label: "THE BLUE ICE" },
    { id: 3, distance: 5110, label: "THE DESCENT" },
  ],
};
