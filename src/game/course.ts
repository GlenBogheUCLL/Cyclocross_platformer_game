import { Bodies, Composite, type Body as MatterBody, type Engine } from "matter-js";
import type {
  Checkpoint,
  Collectible,
  CourseObstacle,
  SurfaceDefinition,
  SurfaceId,
  TerrainPoint,
  TerrainZone,
} from "./types";

export const SURFACES: Record<SurfaceId, SurfaceDefinition> = {
  hardpack: {
    id: "hardpack",
    label: "HARDPACK",
    color: "#bc9a67",
    accent: "#edc98b",
    grip: 0.92,
    rollingRetentionPerSecond: 0.99,
    ridingTopSpeedKmh: 29,
    sprintTopSpeedKmh: 45,
    runningTopSpeedKmh: 16,
    runningSprintTopSpeedKmh: 20,
  },
  grass: {
    id: "grass",
    label: "GRASS",
    color: "#4e7852",
    accent: "#91b97d",
    grip: 0.84,
    rollingRetentionPerSecond: 0.97,
    ridingTopSpeedKmh: 28,
    sprintTopSpeedKmh: 42,
    runningTopSpeedKmh: 16,
    runningSprintTopSpeedKmh: 20,
  },
  mud: {
    id: "mud",
    label: "DEEP MUD",
    color: "#544332",
    accent: "#a78658",
    grip: 0.52,
    rollingRetentionPerSecond: 0.78,
    ridingTopSpeedKmh: 9,
    sprintTopSpeedKmh: 9,
    runningTopSpeedKmh: 12.5,
    runningSprintTopSpeedKmh: 13,
  },
  sand: {
    id: "sand",
    label: "SAND PIT",
    color: "#c5a36d",
    accent: "#f1d59a",
    grip: 0.66,
    rollingRetentionPerSecond: 0.88,
    ridingTopSpeedKmh: 9,
    sprintTopSpeedKmh: 9,
    runningTopSpeedKmh: 12.5,
    runningSprintTopSpeedKmh: 13,
  },
  stairs: {
    id: "stairs",
    label: "STAIRS · RUN-UP",
    color: "#766e56",
    accent: "#d0bd8f",
    grip: 0.96,
    rollingRetentionPerSecond: 0.94,
    ridingTopSpeedKmh: 8,
    sprintTopSpeedKmh: 8,
    runningTopSpeedKmh: 10,
    runningSprintTopSpeedKmh: 13,
  },
  wood: {
    id: "wood",
    label: "WOODEN FLYOVER",
    color: "#805a3b",
    accent: "#d0a06a",
    grip: 0.88,
    rollingRetentionPerSecond: 0.99,
    ridingTopSpeedKmh: 29,
    sprintTopSpeedKmh: 45,
    runningTopSpeedKmh: 16,
    runningSprintTopSpeedKmh: 20,
  },
  rock: {
    id: "rock",
    label: "TECHNICAL",
    color: "#777b6c",
    accent: "#c3c4a9",
    grip: 0.72,
    rollingRetentionPerSecond: 0.91,
    ridingTopSpeedKmh: 25,
    sprintTopSpeedKmh: 38,
    runningTopSpeedKmh: 13,
    runningSprintTopSpeedKmh: 16,
  },
};

const COURSE_DEPTH = 950;

function points(start: number, y: number, stops: Array<[number, number]>): TerrainPoint[] {
  return [{ x: start, y }, ...stops.map(([x, pointY]) => ({ x, y: pointY }))];
}

function stairRunUpPoints(): TerrainPoint[] {
  const result: TerrainPoint[] = [{ x: 6250, y: 550 }, { x: 6380, y: 550 }];
  let x = 6380;
  let y = 550;

  for (let step = 0; step < 16; step += 1) {
    x += 55;
    result.push({ x, y });
    y -= 12;
    result.push({ x, y });
  }

  result.push({ x: 7600, y }, { x: 7850, y: 438 });
  return result;
}

export class Course {
  readonly zones: TerrainZone[] = [
    { id: "start-straight", label: "THE START STRAIGHT", surface: "hardpack", start: 0, end: 1750, points: points(0, 540, [[1750, 540]]) },
    { id: "meadow", label: "THE MEADOW", surface: "grass", start: 1750, end: 2350, points: points(1750, 540, [[2050, 525], [2350, 535]]) },
    {
      id: "wooden-flyover",
      label: "THE WOODEN FLYOVER",
      surface: "wood",
      start: 2350,
      end: 3450,
      points: points(2350, 535, [[2700, 385], [3100, 385], [3450, 520]]),
      underlay: { surface: "grass", points: points(2350, 535, [[2700, 515], [3100, 530], [3450, 520]]) },
    },
    { id: "mud-bog", label: "THE MUD BOG", surface: "mud", start: 3450, end: 5100, points: points(3450, 520, [[3800, 535], [4170, 525], [4550, 550], [4800, 538], [5100, 548]]) },
    { id: "sand-pit", label: "SAND PIT", surface: "sand", start: 5100, end: 6250, points: points(5100, 548, [[5400, 562], [5850, 565], [6250, 550]]) },
    {
      id: "stairs-run-up",
      label: "THE STAIR RUN-UP",
      surface: "stairs",
      start: 6250,
      end: 7850,
      points: points(6250, 550, [[6380, 550], [7260, 358], [7600, 358], [7850, 438]]),
      visualPoints: stairRunUpPoints(),
    },
    { id: "technical-descent", label: "THE TECHNICAL DESCENT", surface: "rock", start: 7850, end: 10200, points: points(7850, 438, [[8100, 462], [8320, 500], [8510, 552], [8700, 590], [8940, 575], [9170, 610], [9420, 580], [9700, 596], [9950, 570], [10200, 585]]) },
    { id: "forest-grass", label: "THE FOREST LINE", surface: "grass", start: 10200, end: 12100, points: points(10200, 585, [[10500, 570], [10850, 590], [11200, 570], [11550, 585], [11850, 565], [12100, 570]]) },
    { id: "finish-sprint", label: "THE FINISH SPRINT", surface: "hardpack", start: 12100, end: 13800, points: points(12100, 570, [[13800, 570]]) },
  ];

  readonly obstacles: CourseObstacle[] = [
    { id: "plank-01", type: "barrier", x: 900, height: 34, cleared: false },
    { id: "plank-02", type: "barrier", x: 1270, height: 38, cleared: false },
    { id: "plank-03", type: "barrier", x: 1590, height: 34, cleared: false },
    { id: "plank-04", type: "barrier", x: 2760, height: 36, cleared: false },
    { id: "rock-01", type: "rock", x: 8390, height: 26, cleared: false },
    { id: "rock-02", type: "rock", x: 9080, height: 32, cleared: false },
    { id: "plank-05", type: "barrier", x: 10680, height: 34, cleared: false },
    { id: "plank-06", type: "barrier", x: 11700, height: 40, cleared: false },
  ];

  readonly checkpoints: Checkpoint[] = [
    { id: 1, x: 0, label: "START GATE" },
    { id: 2, x: 3400, label: "MEADOW EXIT" },
    { id: 3, x: 6250, label: "RUN-UP" },
    { id: 4, x: 9250, label: "DESCENT" },
    { id: 5, x: 12100, label: "FINAL SPRINT" },
  ];

  readonly collectibles: Collectible[] = [
    { id: "token-01", x: 700, y: 430, collected: false },
    { id: "token-02", x: 1840, y: 420, collected: false },
    { id: "token-03", x: 3100, y: 420, collected: false },
    { id: "token-04", x: 4420, y: 440, collected: false },
    { id: "token-05", x: 5940, y: 455, collected: false },
    { id: "token-06", x: 7540, y: 345, collected: false },
    { id: "token-07", x: 8790, y: 480, collected: false },
    { id: "token-08", x: 10000, y: 480, collected: false },
    { id: "token-09", x: 11300, y: 470, collected: false },
    { id: "token-10", x: 12800, y: 465, collected: false },
  ];

  readonly finishX = 13800;
  private readonly groundBodies: MatterBody[] = [];

  build(engine: Engine): void {
    for (const zone of this.zones) {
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
        const thickness = COURSE_DEPTH;
        const body = Bodies.rectangle(
          (from.x + to.x) / 2 + normalX * thickness / 2,
          (from.y + to.y) / 2 + normalY * thickness / 2,
          length + 4,
          thickness,
          {
            isStatic: true,
            angle,
            friction: SURFACES[zone.surface].grip,
            frictionStatic: Math.min(1, SURFACES[zone.surface].grip + 0.12),
            label: `terrain:${zone.id}`,
          },
        );
        this.groundBodies.push(body);
      }
    }
    Composite.add(engine.world, this.groundBodies);
  }

  reset(): void {
    for (const obstacle of this.obstacles) obstacle.cleared = false;
    for (const collectible of this.collectibles) collectible.collected = false;
  }

  zoneAt(x: number): TerrainZone {
    return this.zones.find((zone) => x >= zone.start && x < zone.end) ?? this.zones[this.zones.length - 1]!;
  }

  surfaceAt(x: number): SurfaceDefinition {
    return SURFACES[this.zoneAt(x).surface];
  }

  heightAt(x: number): number {
    const zone = this.zoneAt(x);
    const segmentIndex = zone.points.findIndex((point, index) => {
      const next = zone.points[index + 1];
      return next !== undefined && x >= point.x && x <= next.x;
    });
    const from = zone.points[Math.max(0, segmentIndex)]!;
    const to = zone.points[Math.min(zone.points.length - 1, Math.max(1, segmentIndex + 1))]!;
    const ratio = to.x === from.x ? 0 : Math.max(0, Math.min(1, (x - from.x) / (to.x - from.x)));
    return from.y + (to.y - from.y) * ratio;
  }

  slopeAt(x: number): number {
    const zone = this.zoneAt(x);
    const segmentIndex = zone.points.findIndex((point, index) => {
      const next = zone.points[index + 1];
      return next !== undefined && x >= point.x && x <= next.x;
    });
    const from = zone.points[Math.max(0, segmentIndex)]!;
    const to = zone.points[Math.min(zone.points.length - 1, Math.max(1, segmentIndex + 1))]!;
    return Math.atan2(to.y - from.y, to.x - from.x);
  }

  obstacleAt(x: number, radius = 52): CourseObstacle | undefined {
    return this.obstacles.find((obstacle) => !obstacle.cleared && Math.abs(obstacle.x - x) <= radius);
  }

  pointAt(x: number): TerrainPoint {
    return { x, y: this.heightAt(x) };
  }
}
