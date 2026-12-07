import { Bodies, Composite, type Body as MatterBody, type Engine } from "matter-js";
import { PHYSICS_CONFIG, SURFACE_PHYSICS } from "../config/physicsConfig";
import { getTheme } from "../config/themeConfig";
import { getWeather, mixHexColors } from "../config/weatherConfig";
import type {
  Checkpoint,
  Collectible,
  CourseObstacle,
  RaceThemeId,
  SurfaceDefinition,
  SurfaceId,
  TerrainPoint,
  TerrainZone,
  WeatherId,
} from "../game/types";
import { FlatSegment } from "./props/FlatSegment";
import { Flyover } from "./props/Flyover";
import { DownhillSegment } from "./props/DownhillSegment";
import { MudPit } from "./props/MudPit";
import { Planks } from "./props/Planks";
import { SandPit } from "./props/SandPit";
import { SlopeSegment } from "./props/ProfileSegment";
import { Stairs } from "./props/Stairs";
import { BeerTossHazard } from "./props/BeerTossHazard";
import type { CourseBlueprint, CourseBlueprintSegment, EndlessChunk } from "./blueprint";

const SURFACE_LABELS: Record<SurfaceId, string> = {
  hardpack: "HARDPACK",
  grass: "GRASS",
  mud: "DEEP MUD",
  sand: "SAND PIT",
  stairs: "STAIRS · RUN-UP",
  wood: "WOODEN FLYOVER",
  rock: "TECHNICAL",
  snow: "PACKED SNOW",
  ice: "ICE PATCH",
  tarmac: "TARMAC",
};
const MAX_FINISH_ELEVATION_DRIFT = 12;

export class CourseBuilder {
  readonly zones: TerrainZone[] = [];
  readonly obstacles: CourseObstacle[] = [];
  readonly beerHazards: BeerTossHazard[] = [];
  readonly checkpoints: Checkpoint[];
  readonly collectibles: Collectible[];
  readonly elevationDelta: number;
  readonly theme: RaceThemeId;
  readonly name: string;
  private readonly groundBodies = new Map<TerrainZone, MatterBody[]>();

  constructor(readonly blueprint: CourseBlueprint, readonly weather: WeatherId = "DAMP") {
    this.name = blueprint.name;
    this.theme = blueprint.theme;
    let currentX = blueprint.startX;
    let currentY = blueprint.startY;

    for (const segment of blueprint.segments) {
      const result = this.buildSegment(currentX, currentY, segment);
      this.setZoneBiome(
        result.segments,
        this.theme,
        this.weather,
        blueprint.biomeName,
        blueprint.sectorIndex,
      );
      this.zones.push(...result.segments);
      this.obstacles.push(...result.obstacles);
      currentX = result.endX;
      currentY = result.endY;
    }

    this.elevationDelta = currentY - blueprint.startY;
    this.checkpoints = (blueprint.checkpoints ?? []).map((checkpoint) => ({
      id: checkpoint.id,
      x: blueprint.startX + checkpoint.distance,
      label: checkpoint.label,
    }));
    this.collectibles = (blueprint.collectibles ?? []).map((collectible) => {
      const x = blueprint.startX + collectible.distance;
      return {
        id: collectible.id,
        x,
        y: this.heightAt(x) - collectible.heightAboveCourse,
        collected: false,
      };
    });
    for (const obstacle of blueprint.obstacles ?? []) {
      this.obstacles.push({
        id: obstacle.id,
        type: obstacle.type,
        x: blueprint.startX + obstacle.distance,
        height: obstacle.height,
        cleared: false,
      });
    }
    if (this.zones.length === 0) throw new Error(`Course "${blueprint.name}" must define at least one segment.`);
    if (Math.abs(this.elevationDelta) > MAX_FINISH_ELEVATION_DRIFT) {
      throw new Error(
        `Course "${blueprint.name}" ends ${this.elevationDelta.toFixed(1)}px from its start elevation; add a balancing descent or climb.`,
      );
    }
    this.validateSeams();
  }

  get finishX(): number {
    return this.zones[this.zones.length - 1]!.end;
  }

  get endY(): number {
    const lastZone = this.zones[this.zones.length - 1]!;
    return lastZone.points[lastZone.points.length - 1]!.y;
  }

  build(engine: Engine): void {
    for (const zone of this.zones) {
      this.buildTerrainZone(engine, zone);
    }
  }

  appendEndlessChunk(chunk: EndlessChunk, engine: Engine): void {
    const startX = this.finishX;
    const startY = this.endY;
    const previous = this.zones[this.zones.length - 1];
    const firstAddedIndex = this.zones.length;

    if (chunk.checkpoint) {
      this.checkpoints.push({
        id: chunk.checkpoint.id,
        x: startX,
        label: chunk.checkpoint.label,
        isSectorBoundary: true,
        biomeName: chunk.biomeName,
        themeId: chunk.theme,
        weatherId: chunk.weather,
      });
    }
    for (const hazard of chunk.beerHazards ?? []) {
      this.beerHazards.push(new BeerTossHazard(hazard.id, startX + hazard.distance));
    }

    let currentX = startX;
    let currentY = startY;
    for (const segment of chunk.segments) {
      const result = this.buildSegment(currentX, currentY, segment);
      this.setZoneBiome(
        result.segments,
        chunk.theme,
        chunk.weather,
        chunk.biomeName,
        chunk.biomeIndex,
        chunk.biomeId,
      );
      this.zones.push(...result.segments);
      this.obstacles.push(...result.obstacles);
      for (const zone of result.segments) this.buildTerrainZone(engine, zone);
      currentX = result.endX;
      currentY = result.endY;
    }

    const first = this.zones[firstAddedIndex];
    if (
      previous &&
      first &&
      (Math.abs(previous.end - first.start) > 0.001 ||
        Math.abs(previous.points[previous.points.length - 1]!.y - first.points[0]!.y) > 0.001)
    ) {
      throw new Error(`Endless chunk in biome ${chunk.biomeIndex} does not connect to the previous segment.`);
    }
  }

  recycleBefore(x: number, engine: Engine): void {
    let removeCount = 0;
    while (
      removeCount < this.zones.length - 1 &&
      this.zones[removeCount]!.end < x
    ) {
      const zone = this.zones[removeCount]!;
      const bodies = this.groundBodies.get(zone);
      if (bodies) {
        for (const body of bodies) Composite.remove(engine.world, body, true);
        this.groundBodies.delete(zone);
      }
      removeCount += 1;
    }
    if (removeCount === 0) return;
    this.zones.splice(0, removeCount);
    const remainingObstacles = this.obstacles.filter((obstacle) => obstacle.x >= x);
    this.obstacles.splice(0, this.obstacles.length, ...remainingObstacles);
    const remainingCollectibles = this.collectibles.filter((collectible) => collectible.x >= x);
    this.collectibles.splice(0, this.collectibles.length, ...remainingCollectibles);
    const remainingCheckpoints = this.checkpoints.filter((checkpoint) => checkpoint.x >= x);
    this.checkpoints.splice(0, this.checkpoints.length, ...remainingCheckpoints);
    const remainingBeerHazards = this.beerHazards.filter(
      (hazard) => hazard.x >= x || hazard.phase !== "done",
    );
    this.beerHazards.splice(0, this.beerHazards.length, ...remainingBeerHazards);
  }

  reset(): void {
    for (const obstacle of this.obstacles) obstacle.cleared = false;
    for (const collectible of this.collectibles) collectible.collected = false;
    for (const hazard of this.beerHazards) {
      hazard.phase = "waiting";
      hazard.warningRemaining = 0;
      hazard.throwElapsed = 0;
      hazard.cupX = 0;
      hazard.cupY = 0;
      hazard.cupStartX = 0;
      hazard.cupStartY = 0;
      hazard.landingX = 0;
      hazard.landingY = 0;
      hazard.puddleRemaining = 0;
    }
  }

  zoneAt(x: number): TerrainZone {
    return this.zones.find((zone) => x >= zone.start && x < zone.end) ?? this.zones[this.zones.length - 1]!;
  }

  surfaceAt(x: number): SurfaceDefinition {
    const zone = this.zoneAt(x);
    const theme = getTheme(zone.themeId ?? this.theme);
    const weather = getWeather(zone.weatherId ?? this.weather);
    const surfacePhysics = SURFACE_PHYSICS[zone.surface];
    const colors = theme.surfaceColors[zone.surface];
    const weatherModifier = weather.modifiers[zone.surface];
    const definition: SurfaceDefinition = {
      id: zone.surface,
      label: SURFACE_LABELS[zone.surface],
      ...colors,
      ...surfacePhysics,
      ...zone.surfaceOverrides,
      staminaCostMultiplier: weatherModifier.staminaCost,
      runningSpeedMultiplier: weatherModifier.runningSpeed ?? 1,
      wheelSpinMultiplier: weatherModifier.wheelSpin ?? 0,
      vibration: weatherModifier.vibration ?? 0,
    };
    definition.color = mixHexColors(
      definition.color,
      weather.visual.surfaceColorTints[zone.surface],
      weather.visual.surfaceTintStrength,
    );
    definition.accent = mixHexColors(
      definition.accent,
      weather.visual.surfaceColorTints[zone.surface],
      weather.visual.surfaceTintStrength,
    );
    definition.grip = Math.min(
      PHYSICS_CONFIG.bike.maximumFriction,
      definition.grip * theme.baselineGripMultiplier * weatherModifier.traction,
    );
    definition.rollingRetentionPerSecond = Math.max(
      0.4,
      Math.min(0.9999, 1 - (1 - definition.rollingRetentionPerSecond) * weatherModifier.rollingDrag),
    );
    definition.ridingTopSpeedKmh *= weatherModifier.maxSpeed;
    definition.sprintTopSpeedKmh *= weatherModifier.maxSpeed;
    definition.brakeMultiplier =
      (definition.brakeMultiplier ?? 1) * weatherModifier.traction;
    return definition;
  }

  heightAt(x: number): number {
    const zone = this.zoneAt(x);
    return this.profileHeight(zone.points, x);
  }

  slopeAt(x: number): number {
    const zone = this.zoneAt(x);
    const index = this.segmentIndex(zone.points, x);
    const from = zone.points[index]!;
    const to = zone.points[Math.min(zone.points.length - 1, index + 1)]!;
    return Math.atan2(to.y - from.y, to.x - from.x);
  }

  obstacleAt(x: number, radius = 52): CourseObstacle | undefined {
    return this.obstacles.find((obstacle) => !obstacle.cleared && Math.abs(obstacle.x - x) <= radius);
  }

  pointAt(x: number): TerrainPoint {
    return { x, y: this.heightAt(x) };
  }

  private buildSegment(startX: number, startY: number, segment: CourseBlueprintSegment) {
    switch (segment.type) {
      case "flat":
        return FlatSegment(startX, startY, {
          length: segment.length,
          surfaceOverride: segment.surfaceOverride,
          id: segment.id,
          label: segment.label,
        });
      case "profile":
        return SlopeSegment(startX, startY, segment);
      case "downhill":
        return DownhillSegment(startX, startY, segment);
      case "mud":
        return MudPit(startX, startY, segment);
      case "sand":
        return SandPit(startX, startY, segment);
      case "stairs":
        return Stairs(startX, startY, segment);
      case "planks":
        return Planks(startX, startY, {
          count: segment.count,
          spacing: segment.spacing,
          height: segment.height,
          surfaceOverride: segment.surfaceOverride,
          id: segment.id,
          label: segment.label,
        });
      case "flyover":
        return Flyover(startX, startY, segment);
    }
  }

  private setZoneBiome(
    zones: TerrainZone[],
    themeId: RaceThemeId,
    weatherId: WeatherId,
    biomeName?: string,
    sectorIndex?: number,
    biomeId?: string,
  ): void {
    for (const zone of zones) {
      zone.themeId = themeId;
      zone.weatherId = weatherId;
      if (biomeName !== undefined) zone.biomeName = biomeName;
      if (sectorIndex !== undefined) zone.sectorIndex = sectorIndex;
      if (biomeId !== undefined) zone.biomeId = biomeId;
    }
  }

  private buildTerrainZone(engine: Engine, zone: TerrainZone): void {
    if (this.groundBodies.has(zone)) return;
    const surface = this.surfaceAt((zone.start + zone.end) / 2);
    const bodies: MatterBody[] = [];
    for (let index = 0; index < zone.points.length - 1; index += 1) {
      const from = zone.points[index];
      const to = zone.points[index + 1];
      if (!from || !to) continue;

      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const length = Math.hypot(dx, dy);
      const angle = Math.atan2(dy, dx);
      const normalX = -Math.sin(angle);
      const normalY = Math.cos(angle);
      const thickness = PHYSICS_CONFIG.world.courseDepth;
      bodies.push(
        Bodies.rectangle(
          (from.x + to.x) / 2 + normalX * thickness / 2,
          (from.y + to.y) / 2 + normalY * thickness / 2,
          length + 4,
          thickness,
          {
            isStatic: true,
            angle,
            friction: surface.grip,
            frictionStatic: Math.min(
              PHYSICS_CONFIG.bike.maximumFriction,
              surface.grip + PHYSICS_CONFIG.bike.frictionStaticBonus,
            ),
            label: `terrain:${zone.id}`,
          },
        ),
      );
    }
    this.groundBodies.set(zone, bodies);
    Composite.add(engine.world, bodies);
  }

  private validateSeams(): void {
    for (let index = 1; index < this.zones.length; index += 1) {
      const previous = this.zones[index - 1]!;
      const next = this.zones[index]!;
      const previousEnd = previous.points[previous.points.length - 1]!;
      const nextStart = next.points[0]!;
      if (Math.abs(previous.end - next.start) > 0.001 || Math.abs(previousEnd.y - nextStart.y) > 0.001) {
        throw new Error(`Course seam mismatch between "${previous.id}" and "${next.id}".`);
      }
    }
  }

  private profileHeight(points: TerrainPoint[], x: number): number {
    const index = this.segmentIndex(points, x);
    const from = points[index]!;
    const to = points[Math.min(points.length - 1, index + 1)]!;
    const ratio = to.x === from.x ? 0 : Math.max(0, Math.min(1, (x - from.x) / (to.x - from.x)));
    return from.y + (to.y - from.y) * ratio;
  }

  private segmentIndex(points: TerrainPoint[], x: number): number {
    const found = points.findIndex((point, index) => {
      const next = points[index + 1];
      return next !== undefined && x >= point.x && x <= next.x;
    });
    return Math.max(0, found < 0 ? points.length - 2 : found);
  }
}
