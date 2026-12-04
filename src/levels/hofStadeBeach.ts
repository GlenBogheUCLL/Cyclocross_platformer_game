import type { CourseBlueprint } from "../world/blueprint";

export const HOF_STADE_BEACH: CourseBlueprint = {
  name: "Hof-Stade Beach",
  theme: "SAND",
  startX: 0,
  startY: 520,
  segments: [
    { type: "flat", id: "hofstade-woods-start", label: "THE PARK WOODS", length: 1000, surfaceOverride: "grass" },
    {
      type: "profile",
      id: "hofstade-woods-loop",
      label: "THE WOODLAND LOOP",
      surface: "grass",
      length: 1300,
      profile: [{ distance: 300, rise: -30 }, { distance: 700, rise: 40 }, { distance: 1000, rise: 0 }, { distance: 1300, rise: 0 }],
    },
    { type: "planks", id: "hofstade-rhythm-planks", count: 2, spacing: 250, height: 34, surfaceOverride: "grass" },
    { type: "flyover", id: "hofstade-park-flyover", rampLength: 300, height: 120, deckLength: 360 },
    {
      type: "sand",
      id: "hofstade-beach",
      label: "THE LAKESIDE BEACH",
      length: 2500,
      intensity: 0.72,
      profile: [{ distance: 450, rise: 12 }, { distance: 1050, rise: 5 }, { distance: 1500, rise: 18 }, { distance: 2000, rise: 3 }, { distance: 2500, rise: 0 }],
    },
    {
      type: "sand",
      id: "hofstade-beach-dune",
      label: "THE LAST BEACH DUNE",
      length: 750,
      intensity: 0.55,
      profile: [{ distance: 260, rise: -12 }, { distance: 520, rise: -28 }, { distance: 750, rise: -40 }],
    },
    { type: "downhill", id: "hofstade-lakeside-runout", label: "THE LAKESIDE RUN-OUT", length: 550, dropHeight: 40, surface: "grass" },
    { type: "flat", id: "hofstade-finish", label: "THE PARK FINISH", length: 1400, surfaceOverride: "grass" },
  ],
  checkpoints: [
    { id: 1, distance: 0, label: "PARK GATE" },
    { id: 2, distance: 3260, label: "THE FLYOVER" },
    { id: 3, distance: 5760, label: "THE BEACH DUNE" },
  ],
};
