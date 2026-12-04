import type { RaceThemeId } from "../game/types";
import type { CourseBlueprint } from "../world/blueprint";
import { GAVERE_MUDBURG } from "./gavereMudburg";
import { NIGHT_GEM_CROSS } from "./nightGemCross";
import { VAL_DI_COLD } from "./valDiCold";
import { ZON_HOVEN_BOWL } from "./zonHovenBowl";

export type CourseDifficulty = "Easy-Medium" | "Medium-Hard" | "Hard";

export interface CourseDefinition {
  id: string;
  name: string;
  theme: RaceThemeId;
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
    difficulty: "Hard",
    description: "Carry speed into two deep bogs and shoulder the bike over the stair wall.",
    targetTime: 72,
    blueprint: GAVERE_MUDBURG,
  },
  {
    id: "zon-hoven-bowl",
    name: "Zon-Hoven Bowl",
    theme: "SAND",
    difficulty: "Hard",
    description: "Surf the quarry drop, then fight the sand back up to the flyover.",
    targetTime: 76,
    blueprint: ZON_HOVEN_BOWL,
  },
  {
    id: "val-di-cold",
    name: "Val-di-Cold",
    theme: "SNOW",
    difficulty: "Medium-Hard",
    description: "Find grip on packed snow, feather the ice, and take the long alpine descent.",
    targetTime: 68,
    blueprint: VAL_DI_COLD,
  },
  {
    id: "night-gem-cross",
    name: "Night-Gem Cross",
    theme: "NIGHT_HARDPACK",
    difficulty: "Easy-Medium",
    description: "A fast floodlit rhythm course with clean barrier hops and two wooden flyovers.",
    targetTime: 55,
    blueprint: NIGHT_GEM_CROSS,
  },
];
