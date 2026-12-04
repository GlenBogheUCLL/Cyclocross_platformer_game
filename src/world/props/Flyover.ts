import type { TerrainPoint, TerrainZone } from "../../game/types";
import { validatePositive, type PropBuildResult, type PropIdentityOptions } from "./types";

export interface FlyoverOptions extends PropIdentityOptions {
  rampLength: number;
  height: number;
  deckLength: number;
  underlayDepth?: number;
}

export function Flyover(startX: number, startY: number, options: FlyoverOptions): PropBuildResult {
  validatePositive(options.rampLength, "rampLength");
  validatePositive(options.height, "height");
  validatePositive(options.deckLength, "deckLength");

  const rampEndX = startX + options.rampLength;
  const deckEndX = rampEndX + options.deckLength;
  const endX = deckEndX + options.rampLength;
  const deckY = startY - options.height;
  const points: TerrainPoint[] = [
    { x: startX, y: startY },
    { x: rampEndX, y: deckY },
    { x: deckEndX, y: deckY },
    { x: endX, y: startY },
  ];
  const underlayDepth = options.underlayDepth ?? 20;
  const underlay: TerrainPoint[] = [
    { x: startX, y: startY },
    { x: rampEndX, y: startY - underlayDepth },
    { x: deckEndX, y: startY - underlayDepth / 2 },
    { x: endX, y: startY },
  ];
  const segment: TerrainZone = {
    id: options.id ?? "wooden-flyover",
    label: options.label ?? "WOODEN FLYOVER",
    surface: "wood",
    start: startX,
    end: endX,
    points,
    underlay: { surface: "grass", points: underlay },
  };
  return { segments: [segment], obstacles: [], endX, endY: startY };
}
