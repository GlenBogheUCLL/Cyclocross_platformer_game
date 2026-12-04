import type { SurfaceId } from "../../game/types";
import { createSegment, type ProfileSegmentOptions, type PropBuildResult } from "./types";

export interface SlopeSegmentOptions extends ProfileSegmentOptions {
  surface: SurfaceId;
}

export function SlopeSegment(
  startX: number,
  startY: number,
  options: SlopeSegmentOptions,
): PropBuildResult {
  return createSegment(
    startX,
    startY,
    options,
    { surface: options.surface, id: "slope-segment", label: "COURSE SLOPE" },
  );
}
