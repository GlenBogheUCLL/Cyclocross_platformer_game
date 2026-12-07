import type { CourseObstacle, RaceThemeId, SurfaceId, WeatherId } from "../game/types";
import type { RelativeTerrainPoint } from "./props/types";

interface IdentifiedBlueprintSegment {
  id?: string;
  label?: string;
}

export type CourseBlueprintSegment =
  | (IdentifiedBlueprintSegment & { type: "flat"; length: number; surfaceOverride?: SurfaceId })
  | (IdentifiedBlueprintSegment & { type: "profile"; length: number; rise?: number; surface: SurfaceId; profile?: RelativeTerrainPoint[] })
  | (IdentifiedBlueprintSegment & { type: "downhill"; length: number; dropHeight: number; surface?: SurfaceId })
  | (IdentifiedBlueprintSegment & { type: "mud"; length: number; intensity: number; profile?: RelativeTerrainPoint[] })
  | (IdentifiedBlueprintSegment & { type: "sand"; length: number; intensity: number; profile?: RelativeTerrainPoint[] })
  | (IdentifiedBlueprintSegment & { type: "stairs"; length: number; height: number; steps?: number })
  | (IdentifiedBlueprintSegment & { type: "planks"; count: number; spacing: number; height: number; surfaceOverride?: SurfaceId })
  | (IdentifiedBlueprintSegment & { type: "flyover"; rampLength: number; height: number; deckLength: number; underlayDepth?: number });

export interface CourseBlueprint {
  name: string;
  theme: RaceThemeId;
  biomeName?: string;
  sectorIndex?: number;
  startX: number;
  startY: number;
  segments: CourseBlueprintSegment[];
  checkpoints?: Array<{ id: number; distance: number; label: string }>;
  collectibles?: Array<{ id: string; distance: number; heightAboveCourse: number }>;
  obstacles?: Array<Omit<CourseObstacle, "x" | "cleared"> & { distance: number }>;
}

export interface EndlessChunk {
  biomeId: string;
  biomeIndex: number;
  biomeName: string;
  theme: RaceThemeId;
  weather: WeatherId;
  ground: SurfaceId;
  segments: CourseBlueprintSegment[];
  beerHazards?: Array<{ id: string; distance: number }>;
  checkpoint?: {
    id: number;
    label: string;
  };
}
