import type { Engine } from "matter-js";
import { PHYSICS_CONFIG } from "../config/physicsConfig";
import { getWeather } from "../config/weatherConfig";
import type { RaceThemeId, SurfaceId, WeatherId } from "../game/types";
import type { CourseBuilder } from "./CourseBuilder";
import type { CourseBlueprintSegment, EndlessChunk } from "./blueprint";

export const BIOME_LENGTH_METERS = 1000;
const BIOME_LENGTH_PIXELS = BIOME_LENGTH_METERS * PHYSICS_CONFIG.world.pixelsPerMeter;
const LOOK_AHEAD_PIXELS = 2500;
const CLEANUP_BEHIND_PIXELS = 1500;
const OPENING_RUNWAY_LENGTH = 750;
const START_RIDER_X = 150;
const ELEVATION_SAFETY_LIMIT = -150;
const MIN_FIRM_APPROACH_LENGTH = 220;
const MIN_PIT_LENGTH = 260;
const MAX_PIT_LENGTH = 480;

type EndlessPropKind = "mud" | "sand" | "planks" | "stairs" | "flyover" | "rollers" | "straight";

interface BiomePreset {
  id: string;
  name: string;
  theme: RaceThemeId;
  weather: WeatherId;
  ground: SurfaceId;
  propWeights: Record<EndlessPropKind, number>;
}

const BIOME_PRESETS: readonly BiomePreset[] = [
  {
    id: "flemish-mud-classic",
    name: "FLEMISH MUD CLASSIC",
    theme: "MUD",
    weather: "RAIN",
    ground: "grass",
    propWeights: { mud: 40, stairs: 22, planks: 22, flyover: 8, sand: 4, rollers: 4, straight: 0 },
  },
  {
    id: "coastal-sand-dunes",
    name: "COASTAL SAND DUNES",
    theme: "SAND",
    weather: "DRY",
    ground: "hardpack",
    propWeights: { sand: 38, flyover: 22, rollers: 24, planks: 8, stairs: 4, mud: 4, straight: 0 },
  },
  {
    id: "alpine-snow-pass",
    name: "ALPINE SNOW PASS",
    theme: "SNOW",
    weather: "SNOWFALL",
    ground: "snow",
    propWeights: { stairs: 28, flyover: 24, rollers: 28, planks: 12, mud: 4, sand: 4, straight: 0 },
  },
  {
    id: "frosted-quarry",
    name: "FROSTED QUARRY",
    theme: "HARDPACK",
    weather: "FROST",
    ground: "hardpack",
    propWeights: { straight: 28, planks: 26, mud: 16, sand: 16, flyover: 8, stairs: 6, rollers: 0 },
  },
  {
    id: "night-floodlight-circuit",
    name: "NIGHT FLOODLIGHT CIRCUIT",
    theme: "NIGHT_HARDPACK",
    weather: "DAMP",
    ground: "hardpack",
    propWeights: { planks: 30, flyover: 26, stairs: 20, rollers: 10, mud: 8, straight: 6, sand: 0 },
  },
];

function randomRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function randomInt(min: number, max: number): number {
  return Math.floor(randomRange(min, max + 1));
}

export class EndlessGenerator {
  private currentBiomeIndex = 0;
  private currentBiome: BiomePreset = this.pickBiome(null);
  private nextBoundaryX = START_RIDER_X + BIOME_LENGTH_PIXELS;
  private relativeY = 0;
  private chunkCounter = 0;
  private lastPropKind: EndlessPropKind | null = null;

  createStartingChunk(): EndlessChunk {
    return {
      biomeIndex: this.currentBiomeIndex,
      biomeName: this.currentBiome.name,
      theme: this.currentBiome.theme,
      weather: this.currentBiome.weather,
      ground: this.currentBiome.ground,
      segments: [
        {
          type: "flat",
          id: "endless-start-runway",
          label: this.currentBiome.name,
          length: OPENING_RUNWAY_LENGTH,
          surfaceOverride: this.currentBiome.ground,
        },
      ],
    };
  }

  update(
    playerX: number,
    cameraX: number,
    course: CourseBuilder,
    engine: Engine,
  ): void {
    const horizonX = Math.max(playerX, cameraX) + LOOK_AHEAD_PIXELS;
    while (course.finishX < horizonX) {
      const chunk = this.createNextChunk(course.finishX);
      course.appendEndlessChunk(chunk, engine);
    }

    course.recycleBefore(
      Math.min(playerX, cameraX) - CLEANUP_BEHIND_PIXELS,
      engine,
    );
  }

  private createNextChunk(courseEndX: number): EndlessChunk {
    // Switch to a new biome and spawn a 1 km checkpoint arch when reaching the boundary.
    let boundaryCheckpoint: EndlessChunk["checkpoint"];
    if (courseEndX >= this.nextBoundaryX - 1) {
      this.currentBiomeIndex += 1;
      this.currentBiome = this.pickBiome(this.currentBiome.id);
      this.nextBoundaryX += BIOME_LENGTH_PIXELS;
      this.lastPropKind = null;
      const weather = getWeather(this.currentBiome.weather);
      boundaryCheckpoint = {
        id: this.currentBiomeIndex,
        label: `${this.currentBiome.name} · ${weather.name.toUpperCase()}`,
      };
    }

    const biome = this.currentBiome;
    const difficulty = this.currentBiomeIndex;
    const remainingToBoundary = Math.round(this.nextBoundaryX - courseEndX);
    const idPrefix = `endless-b${biome.id}-${this.chunkCounter++}`;

    // After a biome arch, open with a clean lead-in flat before the first obstacle.
    if (boundaryCheckpoint) {
      const leadInLength = Math.min(remainingToBoundary, randomInt(280, 380));
      return {
        biomeIndex: this.currentBiomeIndex,
        biomeName: biome.name,
        theme: biome.theme,
        weather: biome.weather,
        ground: biome.ground,
        checkpoint: boundaryCheckpoint,
        segments: [
          {
            type: "flat",
            id: `${idPrefix}-leadin`,
            label: biome.name,
            length: leadInLength,
            surfaceOverride: biome.ground,
          },
        ],
      };
    }

    const flatLength = Math.max(MIN_FIRM_APPROACH_LENGTH, this.pickRecoveryFlatLength(difficulty));
    const propKind = this.pickWeightedProp(biome);
    const { segments: obstacleSegments, length: obstacleLength, deltaY } =
      this.buildObstacle(propKind, biome, difficulty, idPrefix);

    const projectedRelativeY = this.relativeY + deltaY;
    const needsSafetyDescent = projectedRelativeY < ELEVATION_SAFETY_LIMIT;
    const descentDrop = needsSafetyDescent ? Math.round(Math.abs(projectedRelativeY)) : 0;
    const descentLength = needsSafetyDescent
      ? Math.max(360, Math.round(descentDrop * 3.6))
      : 0;
    const totalChunkLength = flatLength + obstacleLength + descentLength;

    // Close out the current 1 km biome cleanly at the boundary without splitting an obstacle across it.
    if (totalChunkLength > remainingToBoundary - 250) {
      return this.createBoundaryClosingChunk(biome, remainingToBoundary, idPrefix);
    }

    this.lastPropKind = propKind;
    this.relativeY = needsSafetyDescent ? 0 : projectedRelativeY;

    const segments: CourseBlueprintSegment[] = [
      {
        type: "flat",
        id: `${idPrefix}-flat`,
        label: biome.name,
        length: flatLength,
        surfaceOverride: biome.ground,
      },
      ...obstacleSegments,
    ];

    if (needsSafetyDescent) {
      segments.push({
        type: "downhill",
        id: `${idPrefix}-safety-descent`,
        label: "ELEVATION RECOVERY",
        length: descentLength,
        dropHeight: descentDrop,
        surface: biome.ground,
      });
    }

    return {
      biomeIndex: this.currentBiomeIndex,
      biomeName: biome.name,
      theme: biome.theme,
      weather: biome.weather,
      ground: biome.ground,
      segments,
    };
  }

  private createBoundaryClosingChunk(
    biome: BiomePreset,
    remainingLength: number,
    idPrefix: string,
  ): EndlessChunk {
    const segments: CourseBlueprintSegment[] = [];
    const safeRemaining = Math.max(1, remainingLength);
    const yDelta = Math.round(this.relativeY);

    if (yDelta < -1) {
      const dropHeight = Math.abs(yDelta);
      const descentLength = Math.min(safeRemaining, Math.max(240, Math.round(dropHeight * 3.6)));
      segments.push({
        type: "downhill",
        id: `${idPrefix}-boundary-descent`,
        label: "APPROACHING CHECKPOINT",
        length: descentLength,
        dropHeight,
        surface: biome.ground,
      });
      const tailLength = safeRemaining - descentLength;
      if (tailLength >= 1) {
        segments.push({
          type: "flat",
          id: `${idPrefix}-boundary-flat`,
          label: biome.name,
          length: tailLength,
          surfaceOverride: biome.ground,
        });
      }
    } else if (yDelta > 1) {
      segments.push({
        type: "profile",
        id: `${idPrefix}-boundary-level`,
        label: "APPROACHING CHECKPOINT",
        surface: biome.ground,
        length: safeRemaining,
        rise: -yDelta,
      });
    } else {
      segments.push({
        type: "flat",
        id: `${idPrefix}-boundary-flat`,
        label: biome.name,
        length: safeRemaining,
        surfaceOverride: biome.ground,
      });
    }

    this.relativeY = 0;
    this.lastPropKind = null;
    return {
      biomeIndex: this.currentBiomeIndex,
      biomeName: biome.name,
      theme: biome.theme,
      weather: biome.weather,
      ground: biome.ground,
      segments,
    };
  }

  private pickRecoveryFlatLength(difficulty: number): number {
    // Shrink rhythm flats gradually from 330-450px toward 250-340px as biomes progress.
    const min = Math.max(250, 330 - difficulty * 14);
    const max = Math.max(320, 450 - difficulty * 18);
    return randomInt(min, max);
  }

  private buildObstacle(
    kind: EndlessPropKind,
    biome: BiomePreset,
    difficulty: number,
    idPrefix: string,
  ): { segments: CourseBlueprintSegment[]; length: number; deltaY: number } {
    const pitMin = Math.min(350, MIN_PIT_LENGTH + difficulty * 16);
    const pitMax = Math.min(MAX_PIT_LENGTH, 360 + difficulty * 22);

    switch (kind) {
      case "mud": {
        const length = randomInt(pitMin, pitMax);
        const intensity = Math.min(0.98, randomRange(0.32, 0.84) + difficulty * 0.04);
        return {
          segments: [{ type: "mud", id: `${idPrefix}-mud`, length, intensity }],
          length,
          deltaY: 0,
        };
      }
      case "sand": {
        const length = randomInt(pitMin, pitMax);
        const intensity = Math.min(0.98, randomRange(0.35, 0.86) + difficulty * 0.04);
        return {
          segments: [{ type: "sand", id: `${idPrefix}-sand`, length, intensity }],
          length,
          deltaY: 0,
        };
      }
      case "planks": {
        const minCount = biome.id === "frosted-quarry" || difficulty >= 2 ? 2 : 1;
        const count = randomInt(minCount, 3);
        const spacing = randomInt(230, 330);
        const height = randomInt(30, Math.min(38, 34 + difficulty));
        return {
          segments: [
            {
              type: "planks",
              id: `${idPrefix}-planks`,
              count,
              spacing,
              height,
              surfaceOverride: biome.ground,
            },
          ],
          length: count * spacing,
          deltaY: 0,
        };
      }
      case "stairs": {
        const height = randomInt(70, Math.min(130, 105 + difficulty * 5));
        // Keep stair grade runnable (~<= 35 deg) while honoring 120-240px length bounds.
        const minLength = Math.max(120, Math.round(height * 1.45));
        const length = randomInt(minLength, 240);
        return {
          segments: [{ type: "stairs", id: `${idPrefix}-stairs`, length, height }],
          length,
          deltaY: -height,
        };
      }
      case "flyover": {
        const height = randomInt(75, Math.min(135, 115 + difficulty * 4));
        const rampLength = randomInt(Math.max(180, Math.round(height * 1.9)), 280);
        const deckLength = randomInt(220, 360);
        return {
          segments: [
            {
              type: "flyover",
              id: `${idPrefix}-flyover`,
              rampLength,
              height,
              deckLength,
            },
          ],
          length: rampLength * 2 + deckLength,
          deltaY: 0,
        };
      }
      case "rollers": {
        const length = randomInt(340, 520);
        const crest = -randomInt(22, 42);
        const trough = randomInt(16, 34);
        return {
          segments: [
            {
              type: "profile",
              id: `${idPrefix}-rollers`,
              label: "ROLLING HILLS",
              surface: biome.ground,
              length,
              profile: [
                { distance: Math.round(length * 0.32), rise: crest },
                { distance: Math.round(length * 0.68), rise: trough },
                { distance: length, rise: 0 },
              ],
            },
          ],
          length,
          deltaY: 0,
        };
      }
      case "straight": {
        const length = randomInt(320, 480);
        return {
          segments: [
            {
              type: "flat",
              id: `${idPrefix}-straight`,
              label: "FAST STRAIGHT",
              length,
              surfaceOverride: "tarmac",
            },
          ],
          length,
          deltaY: 0,
        };
      }
    }
  }

  private pickWeightedProp(biome: BiomePreset): EndlessPropKind {
    const entries = (Object.entries(biome.propWeights) as Array<[EndlessPropKind, number]>)
      .filter(([, weight]) => weight > 0);
    const nonRepeating = entries.filter(([kind]) => kind !== this.lastPropKind);
    const pool = nonRepeating.length > 0 ? nonRepeating : entries;
    const totalWeight = pool.reduce((sum, [, weight]) => sum + weight, 0);
    let roll = Math.random() * totalWeight;
    for (const [kind, weight] of pool) {
      roll -= weight;
      if (roll <= 0) return kind;
    }
    return pool[pool.length - 1]![0];
  }

  private pickBiome(excludeId: string | null): BiomePreset {
    const candidates = BIOME_PRESETS.filter((biome) => biome.id !== excludeId);
    return candidates[Math.floor(Math.random() * candidates.length)]!;
  }
}
