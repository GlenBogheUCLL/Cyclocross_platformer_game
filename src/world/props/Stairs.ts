import type { TerrainPoint, TerrainZone } from "../../game/types";
import { validatePositive, type PropBuildResult, type PropIdentityOptions } from "./types";

export interface StairsOptions extends PropIdentityOptions {
  length: number;
  height: number;
  steps?: number;
}

export function Stairs(startX: number, startY: number, options: StairsOptions): PropBuildResult {
  validatePositive(options.length, "length");
  validatePositive(options.height, "height");
  const stepCount = options.steps ?? Math.max(1, Math.round(options.length / 55));
  if (!Number.isInteger(stepCount) || stepCount < 1) {
    throw new RangeError("steps must be a positive integer.");
  }

  const endX = startX + options.length;
  const endY = startY - options.height;
  const visualPoints: TerrainPoint[] = [
    { x: startX, y: startY },
    { x: startX, y: startY },
  ];
  for (let step = 1; step <= stepCount; step += 1) {
    const x = startX + options.length * step / stepCount;
    const treadY = startY - options.height * (step - 1) / stepCount;
    const riserY = startY - options.height * step / stepCount;
    visualPoints.push({ x, y: treadY }, { x, y: riserY });
  }

  const segment: TerrainZone = {
    id: options.id ?? "stairs",
    label: options.label ?? "STAIR RUN-UP",
    surface: "stairs",
    start: startX,
    end: endX,
    points: [{ x: startX, y: startY }, { x: endX, y: endY }],
    visualPoints,
  };
  return { segments: [segment], obstacles: [], endX, endY };
}
