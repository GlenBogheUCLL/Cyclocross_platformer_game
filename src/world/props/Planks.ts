import type { SurfaceId } from "../../game/types";
import { createSegment, validatePositive, type PropBuildResult, type PropIdentityOptions } from "./types";

export interface PlanksOptions extends PropIdentityOptions {
  count: number;
  spacing: number;
  height: number;
  surfaceOverride?: SurfaceId;
}

export function Planks(
  startX: number,
  startY: number,
  options: PlanksOptions,
): PropBuildResult {
  if (!Number.isInteger(options.count) || options.count < 1) {
    throw new RangeError("count must be a positive integer.");
  }
  validatePositive(options.spacing, "spacing");
  validatePositive(options.height, "height");

  const length = options.count * options.spacing;
  const result = createSegment(
    startX,
    startY,
    {
      length,
      surface: options.surfaceOverride,
      id: options.id,
      label: options.label,
    },
    { surface: options.surfaceOverride ?? "hardpack", id: "planks-run", label: "WOODEN PLANKS" },
  );
  result.obstacles = Array.from({ length: options.count }, (_, index) => ({
    id: `${options.id ?? "plank"}-${String(index + 1).padStart(2, "0")}`,
    type: "barrier" as const,
    x: startX + options.spacing * (index + 1),
    height: options.height,
    cleared: false,
  }));
  return result;
}
