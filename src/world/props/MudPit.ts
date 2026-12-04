import type { SurfaceDefinition } from "../../game/types";
import { createSegment, validateIntensity, type ProfileSegmentOptions, type PropBuildResult } from "./types";

export interface MudPitOptions extends ProfileSegmentOptions {
  intensity: number;
}

export function MudPit(startX: number, startY: number, options: MudPitOptions): PropBuildResult {
  validateIntensity(options.intensity);
  const intensity = options.intensity;
  const overrides: Partial<SurfaceDefinition> = {
    label: intensity >= 0.75 ? "DEEP MUD" : "SHALLOW MUD",
    grip: interpolate(0.7, 0.42, intensity),
    rollingRetentionPerSecond: interpolate(0.96, 0.78, intensity),
    ridingTopSpeedKmh: interpolate(15, 9, intensity),
    sprintTopSpeedKmh: interpolate(15, 9, intensity),
    staminaDrainMultiplier: interpolate(1.4, 2.75, intensity),
    terrainEffortMultiplier: interpolate(1.2, 1.8, intensity),
  };
  const result = createSegment(
    startX,
    startY,
    { ...options, surface: "mud" },
    { surface: "mud", id: "mud-pit", label: overrides.label! },
  );
  result.segments[0]!.surfaceOverrides = overrides;
  return result;
}

function interpolate(start: number, end: number, amount: number): number {
  return start + (end - start) * amount;
}
