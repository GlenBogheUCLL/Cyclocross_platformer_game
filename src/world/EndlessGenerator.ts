import type { Engine } from "matter-js";
import type { RaceThemeId, SurfaceId, WeatherId } from "../game/types";
import type { CourseBuilder } from "./CourseBuilder";
import type { CourseBlueprintSegment, EndlessSector } from "./blueprint";

interface EndlessBiome {
  id: string;
  name: string;
  theme: RaceThemeId;
  weather: WeatherId;
  ground: SurfaceId;
  challenge: "mud" | "sand" | "snow" | "ice";
}

const BIOMES: readonly EndlessBiome[] = [
  { id: "muddy-bog", name: "MUDDY BOG", theme: "MUD", weather: "RAIN", ground: "grass", challenge: "mud" },
  { id: "sand-dunes", name: "SAND DUNES", theme: "SAND", weather: "DRY", ground: "hardpack", challenge: "sand" },
  { id: "alpine-pass", name: "ALPINE PASS", theme: "SNOW", weather: "SNOWFALL", ground: "snow", challenge: "snow" },
  { id: "frosted-woods", name: "FROSTED WOODS", theme: "SNOW", weather: "FROST", ground: "grass", challenge: "ice" },
  { id: "night-circuit", name: "NIGHT CIRCUIT", theme: "NIGHT_HARDPACK", weather: "DAMP", ground: "hardpack", challenge: "ice" },
];

const PIXELS_PER_KILOMETER = 45_000;
const GENERATE_AHEAD_DISTANCE = 7_000;
const RECYCLE_BEHIND_DISTANCE = 1_500;
const MIN_SECTOR_LENGTH = 22_500;
const MAX_SECTOR_LENGTH = 36_000;

export class EndlessGenerator {
  private nextSectorIndex = 0;
  private previousBiomeId: string | null = null;

  createStartingSector(): EndlessSector {
    return this.createSector(0);
  }

  update(
    playerX: number,
    cameraX: number,
    course: CourseBuilder,
    engine: Engine,
  ): void {
    while (course.finishX - playerX < GENERATE_AHEAD_DISTANCE) {
      const distanceKm = Math.max(0, playerX / PIXELS_PER_KILOMETER);
      const sector = this.createSector(distanceKm);
      course.appendEndlessSector(sector, engine);
    }

    course.recycleBefore(
      Math.min(playerX, cameraX) - RECYCLE_BEHIND_DISTANCE,
      engine,
    );
  }

  private createSector(distanceKm: number): EndlessSector {
    const biome = this.pickBiome();
    const index = this.nextSectorIndex;
    this.nextSectorIndex += 1;
    this.previousBiomeId = biome.id;

    const difficulty = Math.floor(distanceKm / 2);
    const pitLength = 4_200 + Math.min(difficulty * 300, 2_400);
    const stairsLength = 2_800 + Math.min(difficulty * 120, 1_200);
    const stairsHeight = 340 + Math.min(difficulty * 38, 250);
    const plankCount = 2 + Math.min(1, Math.floor(difficulty / 2));
    const plankSpacing = 440;
    const rampLength = Math.max(900, 1_250 - difficulty * 35);
    const flyoverHeight = 280 + Math.min(difficulty * 28, 180);
    const flyoverDeckLength = 700;
    const approachLength = index === 0 ? 8_000 : 3_500;
    const fixedLength =
      approachLength +
      pitLength +
      plankCount * plankSpacing +
      stairsLength * 2 +
      rampLength * 2 +
      flyoverDeckLength;
    const targetLength = Math.max(
      index === 0
        ? MIN_SECTOR_LENGTH
        : MIN_SECTOR_LENGTH + Math.random() * (MAX_SECTOR_LENGTH - MIN_SECTOR_LENGTH),
      fixedLength + 2_500,
    );
    const recoveryLength = targetLength - fixedLength;
    const identity = `endless-sector-${index}`;
    const segments: CourseBlueprintSegment[] = [
      { type: "flat", id: `${identity}-approach`, length: approachLength, surfaceOverride: biome.ground },
      this.createChallengeSegment(biome, pitLength, difficulty, identity),
      {
        type: "planks",
        id: `${identity}-planks`,
        count: plankCount,
        spacing: plankSpacing,
        height: 24 + Math.min(difficulty * 4, 22),
        surfaceOverride: "wood",
      },
      { type: "stairs", id: `${identity}-stairs`, length: stairsLength, height: stairsHeight },
      { type: "downhill", id: `${identity}-descent`, length: stairsLength, dropHeight: stairsHeight, surface: biome.ground },
      {
        type: "flyover",
        id: `${identity}-flyover`,
        rampLength,
        height: flyoverHeight,
        deckLength: flyoverDeckLength,
      },
      { type: "flat", id: `${identity}-recovery`, length: recoveryLength, surfaceOverride: biome.ground },
    ];

    return {
      index,
      biomeName: biome.name,
      theme: biome.theme,
      weather: biome.weather,
      segments,
    };
  }

  private createChallengeSegment(
    biome: EndlessBiome,
    length: number,
    difficulty: number,
    identity: string,
  ): CourseBlueprintSegment {
    const intensity = Math.min(1, 0.48 + difficulty * 0.06);
    const id = `${identity}-${biome.id}-challenge`;
    if (biome.challenge === "mud") return { type: "mud", id, length, intensity };
    if (biome.challenge === "sand") return { type: "sand", id, length, intensity };
    return {
      type: "profile",
      id,
      length,
      surface: biome.challenge,
      profile: [
        { distance: length * 0.34, rise: -26 },
        { distance: length * 0.68, rise: 14 },
        { distance: length, rise: 0 },
      ],
    };
  }

  private pickBiome(): EndlessBiome {
    const candidates = BIOMES.filter((biome) => biome.id !== this.previousBiomeId);
    return candidates[Math.floor(Math.random() * candidates.length)]!;
  }
}
