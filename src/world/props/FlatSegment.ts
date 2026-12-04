import type { SurfaceId } from "../../game/types";
import { createSegment, type PropBuildResult, type PropIdentityOptions } from "./types";

export interface FlatSegmentOptions extends PropIdentityOptions {
  length: number;
  surfaceOverride?: SurfaceId;
}

export function FlatSegment(
  startX: number,
  startY: number,
  options: FlatSegmentOptions,
): PropBuildResult {
  return createSegment(
    startX,
    startY,
    { length: options.length, surface: options.surfaceOverride, id: options.id, label: options.label },
    { surface: "hardpack", id: "flat-segment", label: "RACE COURSE" },
  );
}
