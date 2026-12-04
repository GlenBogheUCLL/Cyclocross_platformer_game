import type { RaceThemeId, WeatherId } from "../game/types";
import type { CourseBlueprint } from "../world/blueprint";
import { BERINGEN_MINE_CROSS } from "./beringenMineCross";
import { GAVERE_MUDBURG } from "./gavereMudburg";
import { HOF_STADE_BEACH } from "./hofStadeBeach";
import { KOK_SIDE_DUNES } from "./kokSideDunes";
import { KOPPEN_HILL_CROSS } from "./koppenHillCross";
import { NIGHT_GEM_CROSS } from "./nightGemCross";
import { VAL_DI_COLD } from "./valDiCold";
import { ZON_HOVEN_BOWL } from "./zonHovenBowl";

export type CourseDifficulty = "Easy-Medium" | "Medium-Hard" | "Hard";

export interface CourseDefinition {
  id: string;
  name: string;
  theme: RaceThemeId;
  recommendedWeather: WeatherId;
  difficulty: CourseDifficulty;
  description: string;
  targetTime: number;
  blueprint: CourseBlueprint;
}

export const COURSES: readonly CourseDefinition[] = [
  {
    id: "gavere-mudburg",
    name: "Gavere-Mudburg",
    theme: "MUD",
    recommendedWeather: "RAIN",
    difficulty: "Hard",
    description: "Carry speed into two deep bogs and shoulder the bike over the stair wall.",
    targetTime: 72,
    blueprint: GAVERE_MUDBURG,
  },
  {
    id: "zon-hoven-bowl",
    name: "Zon-Hoven Bowl",
    theme: "SAND",
    recommendedWeather: "DRY",
    difficulty: "Hard",
    description: "Surf the quarry drop, then fight the sand back up to the flyover.",
    targetTime: 76,
    blueprint: ZON_HOVEN_BOWL,
  },
  {
    id: "val-di-cold",
    name: "Val-di-Cold",
    theme: "SNOW",
    recommendedWeather: "SNOWFALL",
    difficulty: "Medium-Hard",
    description: "Find grip on packed snow, feather the ice, and take the long alpine descent.",
    targetTime: 68,
    blueprint: VAL_DI_COLD,
  },
  {
    id: "night-gem-cross",
    name: "Night-Gem Cross",
    theme: "NIGHT_HARDPACK",
    recommendedWeather: "DAMP",
    difficulty: "Easy-Medium",
    description: "A fast floodlit rhythm course with clean barrier hops and two wooden flyovers.",
    targetTime: 55,
    blueprint: NIGHT_GEM_CROSS,
  },
  {
    id: "koppen-hill-cross",
    name: "Koppen-Hill Cross",
    theme: "MUD",
    recommendedWeather: "RAIN",
    difficulty: "Hard",
    description: "Grind up the gravel wall and staircase, then recover on the long descent.",
    targetTime: 73,
    blueprint: KOPPEN_HILL_CROSS,
  },
  {
    id: "kok-side-dunes",
    name: "Kok-Side Dunes",
    theme: "SAND",
    recommendedWeather: "DRY",
    difficulty: "Hard",
    description: "Three rolling sand dunes split by fast grassy recovery stretches.",
    targetTime: 70,
    blueprint: KOK_SIDE_DUNES,
  },
  {
    id: "beringen-mine-cross",
    name: "Beringen Mine-Cross",
    theme: "HARDPACK",
    recommendedWeather: "DAMP",
    difficulty: "Medium-Hard",
    description: "Climb the slag heaps, thread two flyovers, and bomb down the gravel descent.",
    targetTime: 66,
    blueprint: BERINGEN_MINE_CROSS,
  },
  {
    id: "hof-stade-beach",
    name: "Hof-Stade Beach",
    theme: "SAND",
    recommendedWeather: "DRY",
    difficulty: "Easy-Medium",
    description: "A quick park loop, rhythmic planks, and a long lakeside beach sand section.",
    targetTime: 64,
    blueprint: HOF_STADE_BEACH,
  },
];
