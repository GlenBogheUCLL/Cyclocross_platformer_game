import type { Body } from "matter-js";
import type { BeerTossHazard } from "../world/props/BeerTossHazard";

export type SurfaceId =
  | "hardpack"
  | "grass"
  | "mud"
  | "sand"
  | "stairs"
  | "wood"
  | "rock"
  | "snow"
  | "ice"
  | "tarmac";
export type RiderMode = "riding" | "running";
export type RacePhase = "home" | "countdown" | "racing" | "paused" | "crashed" | "finished" | "endless_summary";
export type RaceThemeId = "MUD" | "SAND" | "SNOW" | "NIGHT_HARDPACK" | "HARDPACK";
export type WeatherId = "DRY" | "DAMP" | "RAIN" | "FROST" | "SNOWFALL";
export type WeatherSelection = "DYNAMIC" | WeatherId;
export type WeatherParticleEffect = "NONE" | "RAIN" | "SNOW" | "MIST";

export interface SurfaceDefinition {
  id: SurfaceId;
  label: string;
  color: string;
  accent: string;
  grip: number;
  rollingRetentionPerSecond: number;
  ridingTopSpeedKmh: number;
  sprintTopSpeedKmh: number;
  runningTopSpeedKmh: number;
  runningSprintTopSpeedKmh: number;
  staminaDrainMultiplier: number;
  staminaCostMultiplier: number;
  terrainEffortMultiplier: number;
  runningSpeedMultiplier: number;
  wheelSpinMultiplier: number;
  vibration: number;
  brakeMultiplier?: number;
}

export interface TerrainPoint {
  x: number;
  y: number;
}

export interface TerrainZone {
  id: string;
  label: string;
  surface: SurfaceId;
  themeId?: RaceThemeId;
  weatherId?: WeatherId;
  biomeId?: string;
  biomeName?: string;
  sectorIndex?: number;
  start: number;
  end: number;
  points: TerrainPoint[];
  visualPoints?: TerrainPoint[];
  surfaceOverrides?: Partial<SurfaceDefinition>;
  underlay?: {
    surface: SurfaceId;
    points: TerrainPoint[];
  };
}

export interface CourseObstacle {
  id: string;
  type: "barrier" | "rock";
  x: number;
  height: number;
  cleared: boolean;
}

export interface Collectible {
  id: string;
  x: number;
  y: number;
  collected: boolean;
}

export interface Checkpoint {
  id: number;
  x: number;
  label: string;
  isSectorBoundary?: boolean;
  biomeName?: string;
  themeId?: RaceThemeId;
  weatherId?: WeatherId;
}

export interface InputState {
  pedal: boolean;
  brake: boolean;
  hopHeld: boolean;
  hopPressed: boolean;
  hopReleased: boolean;
  dismountPressed: boolean;
  sprint: boolean;
  bikeSprint: boolean;
  lean: number;
  left: boolean;
  right: boolean;
}

export interface BikeState {
  chassis: Body;
  frontWheel: Body;
  rearWheel: Body;
  runner: Body | null;
  mode: RiderMode;
  grounded: boolean;
  speed: number;
  angle: number;
  lean: number;
  sprinting: boolean;
  airTime: number;
  slope: number;
}

export interface GameSnapshot {
  width: number;
  height: number;
  cameraX: number;
  cameraY: number;
  phase: RacePhase;
  mode: RiderMode;
  bike: BikeState;
  elapsed: number;
  penalty: number;
  progress: number;
  score: number;
  combo: number;
  surface: SurfaceDefinition;
  theme: RaceThemeId;
  weather: WeatherId;
  zones: TerrainZone[];
  obstacles: CourseObstacle[];
  beerHazards: BeerTossHazard[];
  collectibles: Collectible[];
  checkpoints: Checkpoint[];
  lastCheckpoint: Checkpoint;
  finishX: number;
  hopCharge: number;
  vaulting: boolean;
  speedPulse: number;
  beerSplashRemaining: number;
  showFinishFlash: boolean;
  endlessMode: boolean;
}
