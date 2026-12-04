import "./styles.css";
import { Game } from "./game/game";

const canvas = document.querySelector<HTMLCanvasElement>("#game-canvas");
if (!canvas) throw new Error("Missing #game-canvas element.");

new Game(canvas).start();
