import type { CourseObstacle, SurfaceId, TerrainPoint, TerrainZone } from "../../game/types";

export interface RelativeTerrainPoint {
  distance: number;
  rise: number;
}

export interface PropBuildResult {
  segments: TerrainZone[];
  obstacles: CourseObstacle[];
  endX: number;
  endY: number;
}

export interface PropIdentityOptions {
  id?: string;
  label?: string;
}

export interface ProfileSegmentOptions extends PropIdentityOptions {
  length: number;
  rise?: number;
  surface?: SurfaceId;
  profile?: RelativeTerrainPoint[];
}

export function createSegment(
  startX: number,
  startY: number,
  options: ProfileSegmentOptions,
  defaults: { surface: SurfaceId; id: string; label: string },
): PropBuildResult {
  validatePositive(options.length, "length");
  const profile = [...(options.profile ?? [])].sort((a, b) => a.distance - b.distance);
  for (const point of profile) {
    if (!Number.isFinite(point.distance) || !Number.isFinite(point.rise) || point.distance <= 0 || point.distance > options.length) {
      throw new RangeError("Profile distances must be finite and inside the segment length.");
    }
  }

  const finalRise = options.rise ?? profile[profile.length - 1]?.rise ?? 0;
  const profileWithEnd = profile.filter((point) => point.distance < options.length);
  profileWithEnd.push({ distance: options.length, rise: finalRise });
  const points: TerrainPoint[] = [
    { x: startX, y: startY },
    ...profileWithEnd.map((point) => ({ x: startX + point.distance, y: startY + point.rise })),
  ];
  const endY = startY + finalRise;
  const segment: TerrainZone = {
    id: options.id ?? defaults.id,
    label: options.label ?? defaults.label,
    surface: options.surface ?? defaults.surface,
    start: startX,
    end: startX + options.length,
    points,
  };
  return { segments: [segment], obstacles: [], endX: startX + options.length, endY };
}

export function validatePositive(value: number, name: string): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new RangeError(`${name} must be a positive finite number.`);
  }
}

export function validateIntensity(intensity: number): void {
  if (!Number.isFinite(intensity) || intensity < 0 || intensity > 1) {
    throw new RangeError("intensity must be a finite number between 0 and 1.");
  }
}
