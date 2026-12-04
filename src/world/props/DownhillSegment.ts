import type { SurfaceId } from "../../game/types";
import { createSegment, validatePositive, type PropBuildResult, type PropIdentityOptions } from "./types";

export interface DownhillSegmentOptions extends PropIdentityOptions {
  length: number;
  dropHeight: number;
  surface?: SurfaceId;
}

export function DownhillSegment(
  startX: number,
  startY: number,
  options: DownhillSegmentOptions,
): PropBuildResult {
  validatePositive(options.dropHeight, "dropHeight");
  return createSegment(
    startX,
    startY,
    {
      length: options.length,
      rise: options.dropHeight,
      surface: options.surface ?? "grass",
      id: options.id,
      label: options.label,
    },
    { surface: "grass", id: "downhill-segment", label: "DOWNHILL RECOVERY" },
  );
}
