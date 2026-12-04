import "./styles.css";
import { Game } from "./game/game";
import { SAND_COURSE } from "./levels/sandCourse";
import { TEST_COURSE } from "./levels/testCourse";

const canvas = document.querySelector<HTMLCanvasElement>("#game-canvas");
if (!canvas) throw new Error("Missing #game-canvas element.");

const courses = { mud: TEST_COURSE, sand: SAND_COURSE } as const;
// Change "mud" to "sand" to preview the alternate themed level.
const activeCourse = courses.mud;
new Game(canvas, activeCourse).start();
