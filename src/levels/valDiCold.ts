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
      length: 900,
      profile: [{ distance: 450, rise: -12 }, { distance: 900, rise: 0 }],
    },
    { type: "flyover", id: "cold-alpine-flyover", rampLength: 300, height: 185, deckLength: 360 },
    { type: "planks", id: "cold-snow-planks", count: 2, spacing: 320, height: 34, surfaceOverride: "snow" },
    {
      type: "profile",
      id: "cold-ice-section",
      label: "THE BLUE ICE",
      surface: "ice",
      length: 1600,
      profile: [
        { distance: 360, rise: 26 },
        { distance: 760, rise: -18 },
        { distance: 1180, rise: 34 },
      ],
    },
    { type: "stairs", id: "cold-medium-stairs", label: "THE ALPINE STEPS", length: 1050, height: 190 },
    {
      type: "profile",
      id: "cold-sweeping-descent",
      label: "THE LONG WAY DOWN",
      surface: "snow",
      length: 1800,
      rise: -190,
      profile: [{ distance: 520, rise: -48 }, { distance: 1150, rise: -132 }],
    },
    {
      type: "profile",
      id: "cold-finish",
      label: "THE FROST LINE",
      surface: "snow",
      length: 1700,
      rise: 0,
      profile: [{ distance: 800, rise: 15 }, { distance: 1320, rise: -5 }],
    },
  ],
  checkpoints: [
    { id: 1, distance: 0, label: "ALPINE START" },
    { id: 2, distance: 2705, label: "THE BLUE ICE" },
    { id: 3, distance: 5355, label: "THE DESCENT" },
  ],
};
