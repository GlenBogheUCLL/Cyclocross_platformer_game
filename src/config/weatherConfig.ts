import type { SurfaceId, WeatherId, WeatherParticleEffect } from "../game/types";

export interface WeatherSurfaceModifier {
  maxSpeed: number;
  rollingDrag: number;
  traction: number;
  staminaCost: number;
  runningSpeed?: number;
  wheelSpin?: number;
  vibration?: number;
}

export interface WeatherPreset {
  id: WeatherId;
  name: string;
  icon: string;
  description: string;
  visual: {
    skyTint: string;
    skyOverlay: string;
    sunGlare?: string;
    particleEffect: WeatherParticleEffect;
    surfaceColorTints: Record<SurfaceId, string>;
    surfaceTintStrength: number;
  };
  modifiers: Record<SurfaceId, WeatherSurfaceModifier>;
}

const NEUTRAL_MODIFIER: WeatherSurfaceModifier = {
  maxSpeed: 1,
  rollingDrag: 1,
  traction: 1,
  staminaCost: 1,
};

function createModifiers(
  overrides: Partial<Record<SurfaceId, Partial<WeatherSurfaceModifier>>>,
): Record<SurfaceId, WeatherSurfaceModifier> {
  const modifier = (surface: SurfaceId): WeatherSurfaceModifier => ({
    ...NEUTRAL_MODIFIER,
    ...overrides[surface],
  });
  return {
    hardpack: modifier("hardpack"),
    grass: modifier("grass"),
    mud: modifier("mud"),
    sand: modifier("sand"),
    stairs: modifier("stairs"),
    wood: modifier("wood"),
    rock: modifier("rock"),
    snow: modifier("snow"),
    ice: modifier("ice"),
    tarmac: modifier("tarmac"),
  };
}

function createSurfaceTints(
  base: string,
  overrides: Partial<Record<SurfaceId, string>>,
): Record<SurfaceId, string> {
  const tint = (surface: SurfaceId): string => overrides[surface] ?? base;
  return {
    hardpack: tint("hardpack"),
    grass: tint("grass"),
    mud: tint("mud"),
    sand: tint("sand"),
    stairs: tint("stairs"),
    wood: tint("wood"),
    rock: tint("rock"),
    snow: tint("snow"),
    ice: tint("ice"),
    tarmac: tint("tarmac"),
  };
}

export const WEATHER_CONFIG: Record<WeatherId, WeatherPreset> = {
  DRY: {
    id: "DRY",
    name: "Dry",
    icon: "☀",
    description: "Sun-baked ground and fast, forgiving mud.",
    visual: {
      skyTint: "rgba(255, 222, 154, 0.06)",
      skyOverlay: "rgba(255, 241, 197, 0.025)",
      sunGlare: "rgba(255, 229, 153, 0.26)",
      particleEffect: "NONE",
      surfaceColorTints: createSurfaceTints("#d8b979", {
        mud: "#bd9257",
        sand: "#ddc182",
        grass: "#a9a16b",
        tarmac: "#bcae8c",
      }),
      surfaceTintStrength: 0.24,
    },
    modifiers: createModifiers({
      mud: { maxSpeed: 1.9, rollingDrag: 0.36, traction: 1.55, staminaCost: 0.62 },
      sand: { maxSpeed: 0.9, rollingDrag: 1.28, traction: 0.86, staminaCost: 1.12 },
      grass: { maxSpeed: 1.03, rollingDrag: 0.94, traction: 1.02, staminaCost: 0.96 },
    }),
  },
  DAMP: {
    id: "DAMP",
    name: "Damp",
    icon: "☁",
    description: "Balanced conditions with sticky grass and firming sand.",
    visual: {
      skyTint: "rgba(99, 123, 130, 0.10)",
      skyOverlay: "rgba(165, 180, 183, 0.035)",
      particleEffect: "MIST",
      surfaceColorTints: createSurfaceTints("#8d9b99", {
        mud: "#776d60",
        sand: "#b8b395",
        grass: "#667b63",
        wood: "#817469",
      }),
      surfaceTintStrength: 0.2,
    },
    modifiers: createModifiers({
      mud: { maxSpeed: 0.9, rollingDrag: 1.22, traction: 0.93, staminaCost: 1.12 },
      sand: { maxSpeed: 1.06, rollingDrag: 0.78, traction: 1.08, staminaCost: 0.92 },
      grass: { maxSpeed: 0.96, rollingDrag: 1.16, traction: 1.04, staminaCost: 1.06 },
    }),
  },
  RAIN: {
    id: "RAIN",
    name: "Rain",
    icon: "☂",
    description: "Heavy bogs, soft turf, and slick wooden boards.",
    visual: {
      skyTint: "rgba(40, 61, 76, 0.23)",
      skyOverlay: "rgba(38, 58, 72, 0.08)",
      particleEffect: "RAIN",
      surfaceColorTints: createSurfaceTints("#63727a", {
        mud: "#3e4543",
        sand: "#a89a83",
        grass: "#52675e",
        wood: "#5b5149",
        tarmac: "#444f56",
      }),
      surfaceTintStrength: 0.29,
    },
    modifiers: createModifiers({
      mud: { maxSpeed: 0.68, rollingDrag: 1.78, traction: 0.8, staminaCost: 1.42 },
      sand: { maxSpeed: 0.92, rollingDrag: 1.2, traction: 0.87, staminaCost: 1.14 },
      grass: { maxSpeed: 0.88, rollingDrag: 1.4, traction: 0.88, staminaCost: 1.12 },
      wood: { maxSpeed: 0.94, rollingDrag: 1.12, traction: 0.58, staminaCost: 1.08, wheelSpin: 0.32 },
      stairs: { traction: 0.82, staminaCost: 1.08, runningSpeed: 0.9 },
      rock: { traction: 0.84, rollingDrag: 1.16 },
      ice: { traction: 0.74, staminaCost: 1.08, wheelSpin: 0.18 },
      tarmac: { traction: 0.88, rollingDrag: 1.12 },
    }),
  },
  FROST: {
    id: "FROST",
    name: "Frost",
    icon: "❄",
    description: "Frozen fast lanes with icy grass and timber.",
    visual: {
      skyTint: "rgba(153, 195, 216, 0.14)",
      skyOverlay: "rgba(224, 242, 250, 0.075)",
      particleEffect: "MIST",
      surfaceColorTints: createSurfaceTints("#c5d9df", {
        mud: "#b6c4c6",
        sand: "#d9e3df",
        grass: "#a9c1c6",
        wood: "#a9c8d1",
        ice: "#c5edf7",
      }),
      surfaceTintStrength: 0.34,
    },
    modifiers: createModifiers({
      mud: { maxSpeed: 2.2, rollingDrag: 0.28, traction: 0.78, staminaCost: 0.7, vibration: 0.12 },
      sand: { maxSpeed: 2.2, rollingDrag: 0.32, traction: 0.84, staminaCost: 0.74 },
      grass: { maxSpeed: 0.96, rollingDrag: 0.9, traction: 0.58, staminaCost: 0.96, wheelSpin: 0.16 },
      wood: { maxSpeed: 0.94, rollingDrag: 0.88, traction: 0.52, staminaCost: 0.96, wheelSpin: 0.2 },
      stairs: { traction: 0.72, runningSpeed: 0.9 },
      rock: { traction: 0.66, rollingDrag: 0.94 },
      snow: { maxSpeed: 1.1, rollingDrag: 0.76, traction: 0.9, staminaCost: 0.94 },
      ice: { traction: 0.58, staminaCost: 0.94, wheelSpin: 0.28 },
      tarmac: { traction: 0.68, rollingDrag: 0.96 },
    }),
  },
  SNOWFALL: {
    id: "SNOWFALL",
    name: "Snowfall",
    icon: "❅",
    description: "Powdered snow slows the firm lanes and buries snow sections.",
    visual: {
      skyTint: "rgba(196, 220, 231, 0.15)",
      skyOverlay: "rgba(237, 247, 250, 0.06)",
      particleEffect: "SNOW",
      surfaceColorTints: createSurfaceTints("#d1e0e2", {
        mud: "#89999b",
        sand: "#d4dedb",
        grass: "#a6bab4",
        snow: "#edf5f5",
        ice: "#b5d8e4",
      }),
      surfaceTintStrength: 0.3,
    },
    modifiers: createModifiers({
      hardpack: { maxSpeed: 0.84, rollingDrag: 1.38, traction: 0.9, staminaCost: 1.08 },
      grass: { maxSpeed: 0.82, rollingDrag: 1.45, traction: 0.86, staminaCost: 1.12 },
      mud: { maxSpeed: 0.8, rollingDrag: 1.28, traction: 0.88, staminaCost: 1.14 },
      sand: { maxSpeed: 0.8, rollingDrag: 1.4, traction: 0.82, staminaCost: 1.22 },
      snow: { maxSpeed: 0.66, rollingDrag: 1.72, traction: 0.78, staminaCost: 1.42 },
      stairs: { traction: 0.9, staminaCost: 1.12 },
      wood: { traction: 0.84, rollingDrag: 1.14 },
      rock: { traction: 0.8, rollingDrag: 1.16 },
      ice: { traction: 0.72, staminaCost: 1.12, wheelSpin: 0.18 },
      tarmac: { maxSpeed: 0.88, rollingDrag: 1.24, traction: 0.9, staminaCost: 1.04 },
    }),
  },
};

export function getWeather(weatherId: WeatherId): WeatherPreset {
  return WEATHER_CONFIG[weatherId];
}

export function mixHexColors(base: string, tint: string, strength: number): string {
  const parse = (value: string): [number, number, number] => {
    if (!/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(value)) {
      throw new Error(`Invalid weather surface color: ${value}`);
    }
    const normalized = value.slice(1);
    const hex = normalized.length === 3
      ? normalized.split("").map((character) => character + character).join("")
      : normalized;
    const color = Number.parseInt(hex, 16);
    return [(color >> 16) & 255, (color >> 8) & 255, color & 255];
  };
  const baseRgb = parse(base);
  const tintRgb = parse(tint);
  const mixed = baseRgb.map((channel, index) =>
    Math.round(channel + ((tintRgb[index] ?? channel) - channel) * strength),
  );
  return `#${mixed.map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
}

export function isWeatherSelection(value: string): value is "DYNAMIC" | WeatherId {
  return value === "DYNAMIC" || Object.prototype.hasOwnProperty.call(WEATHER_CONFIG, value);
}
