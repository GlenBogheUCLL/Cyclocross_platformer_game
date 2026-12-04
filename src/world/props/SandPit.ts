import type { SurfaceDefinition } from "../../game/types";
import { createSegment, validateIntensity, type ProfileSegmentOptions, type PropBuildResult } from "./types";

export interface SandPitOptions extends ProfileSegmentOptions {
  intensity: number;
}

export function SandPit(startX: number, startY: number, options: SandPitOptions): PropBuildResult {
  validateIntensity(options.intensity);
  const intensity = options.intensity;
  const overrides: Partial<SurfaceDefinition> = {
    label: intensity >= 0.75 ? "DEEP SAND" : "SAND PIT",
    grip: interpolate(0.76, 0.54, intensity),
    rollingRetentionPerSecond: interpolate(0.97, 0.88, intensity),
    ridingTopSpeedKmh: interpolate(15, 9, intensity),
    sprintTopSpeedKmh: interpolate(15, 9, intensity),
    staminaDrainMultiplier: interpolate(1.3, 2.75, intensity),
    terrainEffortMultiplier: interpolate(1.1, 1.5, intensity),
  };
  const result = createSegment(
    startX,
    startY,
    { ...options, surface: "sand" },
    { surface: "sand", id: "sand-pit", label: overrides.label! },
  );
  result.segments[0]!.surfaceOverrides = overrides;
  return result;
}

function interpolate(start: number, end: number, amount: number): number {
  return start + (end - start) * amount;
}
