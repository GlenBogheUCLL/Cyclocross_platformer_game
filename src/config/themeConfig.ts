import type { RaceThemeId, SurfaceId } from "../game/types";

export interface SurfaceColors {
  color: string;
  accent: string;
}

export interface RaceTheme {
  id: RaceThemeId;
  baselineGripMultiplier: number;
  surfaceColors: Record<SurfaceId, SurfaceColors>;
  background: {
    sky: [string, string, string, string];
    glow: string;
    distantRidge: string;
    middleRidge: string;
    nearRidge: string;
    treeTrunk: string;
    treeCanopy: string;
    horizonWash: string;
    snowfall?: boolean;
    nightLighting?: boolean;
  };
}

export const THEME_CONFIG: Record<RaceThemeId, RaceTheme> = {
  MUD: {
    id: "MUD",
    baselineGripMultiplier: 1,
    surfaceColors: {
      hardpack: { color: "#bc9a67", accent: "#edc98b" },
      grass: { color: "#4e7852", accent: "#91b97d" },
      mud: { color: "#544332", accent: "#a78658" },
      sand: { color: "#c5a36d", accent: "#f1d59a" },
      stairs: { color: "#766e56", accent: "#d0bd8f" },
      wood: { color: "#805a3b", accent: "#d0a06a" },
      rock: { color: "#777b6c", accent: "#c3c4a9" },
      snow: { color: "#dce7e1", accent: "#f7fbf8" },
      ice: { color: "#a9c8ce", accent: "#e5f7fb" },
      tarmac: { color: "#454945", accent: "#a9b39a" },
    },
    background: {
      sky: ["#c8ddd2", "#e5e2c9", "#f2cb91", "#e5ae72"],
      glow: "rgba(255,244,204,.76)",
      distantRidge: "#b2c5ab",
      middleRidge: "#829b7d",
      nearRidge: "#617c65",
      treeTrunk: "#536d59",
      treeCanopy: "#45634f",
      horizonWash: "rgba(243,229,190,.34)",
    },
  },
  SAND: {
    id: "SAND",
    baselineGripMultiplier: 0.94,
    surfaceColors: {
      hardpack: { color: "#a98b63", accent: "#e5c998" },
      grass: { color: "#87804e", accent: "#c6b66f" },
      mud: { color: "#6d5845", accent: "#b49469" },
      sand: { color: "#c5a36d", accent: "#f1d59a" },
      stairs: { color: "#8b7857", accent: "#ddc392" },
      wood: { color: "#916742", accent: "#d9aa6b" },
      rock: { color: "#817969", accent: "#cbc2a4" },
      snow: { color: "#e4e9df", accent: "#fffdf1" },
      ice: { color: "#b3cbd0", accent: "#effbfb" },
      tarmac: { color: "#615d52", accent: "#bcb28e" },
    },
    background: {
      sky: ["#b9d1d1", "#e7d9bb", "#efc88b", "#dba96f"],
      glow: "rgba(255,230,174,.72)",
      distantRidge: "#c5ad84",
      middleRidge: "#a18a62",
      nearRidge: "#81734f",
      treeTrunk: "#746047",
      treeCanopy: "#86764e",
      horizonWash: "rgba(244,220,171,.32)",
    },
  },
  SNOW: {
    id: "SNOW",
    baselineGripMultiplier: 0.86,
    surfaceColors: {
      hardpack: { color: "#71828b", accent: "#c9d9df" },
      grass: { color: "#a9bec0", accent: "#e4f0ef" },
      mud: { color: "#687b83", accent: "#b1c8cc" },
      sand: { color: "#c4d2d2", accent: "#f1f7f5" },
      stairs: { color: "#697a82", accent: "#c2d4d7" },
      wood: { color: "#705f52", accent: "#c9a981" },
      rock: { color: "#66757d", accent: "#c6d3d5" },
      snow: { color: "#e9f2f4", accent: "#ffffff" },
      ice: { color: "#8fc7df", accent: "#e0f7ff" },
      tarmac: { color: "#667780", accent: "#c5d5dc" },
    },
    background: {
      sky: ["#8daebd", "#c5dbe0", "#e6eef0", "#d7e3e5"],
      glow: "rgba(245,252,255,.82)",
      distantRidge: "#c1d3d8",
      middleRidge: "#93abb4",
      nearRidge: "#6f8790",
      treeTrunk: "#52636c",
      treeCanopy: "#5c7881",
      horizonWash: "rgba(232,244,246,.48)",
      snowfall: true,
    },
  },
  NIGHT_HARDPACK: {
    id: "NIGHT_HARDPACK",
    baselineGripMultiplier: 1,
    surfaceColors: {
      hardpack: { color: "#4b514c", accent: "#aab29e" },
      grass: { color: "#304c3e", accent: "#7d9b6a" },
      mud: { color: "#3d3833", accent: "#80725b" },
      sand: { color: "#867858", accent: "#c7b27c" },
      stairs: { color: "#55584c", accent: "#b6aa80" },
      wood: { color: "#594634", accent: "#b38a58" },
      rock: { color: "#555c59", accent: "#9da8a0" },
      snow: { color: "#c6d0cc", accent: "#f3f5e8" },
      ice: { color: "#7896a0", accent: "#c4e1e4" },
      tarmac: { color: "#303a42", accent: "#8697a1" },
    },
    background: {
      sky: ["#07101b", "#101d2a", "#1a2c39", "#263642"],
      glow: "rgba(255,239,190,.68)",
      distantRidge: "#35424a",
      middleRidge: "#27353c",
      nearRidge: "#1d2b30",
      treeTrunk: "#172420",
      treeCanopy: "#192d26",
      horizonWash: "rgba(178,190,154,.12)",
      nightLighting: true,
    },
  },
  HARDPACK: {
    id: "HARDPACK",
    baselineGripMultiplier: 1,
    surfaceColors: {
      hardpack: { color: "#857d6e", accent: "#d3c4a4" },
      grass: { color: "#59644c", accent: "#a5a17b" },
      mud: { color: "#51483c", accent: "#9b8261" },
      sand: { color: "#9b8c6b", accent: "#d5c194" },
      stairs: { color: "#777061", accent: "#c5b794" },
      wood: { color: "#69543c", accent: "#c5a26c" },
      rock: { color: "#68645d", accent: "#b1aa9c" },
      snow: { color: "#d9dfdb", accent: "#f8faf5" },
      ice: { color: "#a4bdc3", accent: "#e5f5f6" },
      tarmac: { color: "#55544f", accent: "#b5b19f" },
    },
    background: {
      sky: ["#aab4af", "#d0cfc2", "#dbd1bb", "#a99c83"],
      glow: "rgba(255,244,218,.66)",
      distantRidge: "#a19f90",
      middleRidge: "#828477",
      nearRidge: "#62685e",
      treeTrunk: "#5b5141",
      treeCanopy: "#4b5c48",
      horizonWash: "rgba(221,211,183,.3)",
    },
  },
};

export function getTheme(themeId: RaceThemeId): RaceTheme {
  return THEME_CONFIG[themeId];
}
