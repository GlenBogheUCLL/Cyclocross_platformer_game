export interface JerseyStripe {
  color: string;
  top: number;
  height: number;
}

export interface JerseyStyle {
  id: string;
  name: string;
  baseColor: string;
  stripes: readonly JerseyStripe[];
  emblem?: {
    type: "cross";
    color: string;
  };
}

export interface ColorOption {
  id: string;
  name: string;
  color: string;
}

export interface RiderCustomization {
  jersey: string;
  pants: string;
  helmet: string;
  glasses: string;
}

export interface BikeCustomization {
  frameColor: string;
  specialPaint: string;
  wheels: string;
  barTape: string;
}

export interface Customization {
  rider: RiderCustomization;
  bike: BikeCustomization;
}

export interface WheelTirePreset {
  id: string;
  name: string;
  rimColor: string;
  tireColor: string;
}

export interface SpecialFramePaint {
  id: string;
  name: string;
  baseColor: string;
  accentColors: readonly string[];
  forkColor?: string;
}

export interface BikeFrameAppearance {
  baseColor: string;
  accentColors: readonly string[];
  forkColor?: string;
}

const CUSTOMIZATION_STORAGE_KEY = "mudline:customization:v2";
const LEGACY_RIDER_CUSTOMIZATION_STORAGE_KEY = "mudline:rider-customization:v1";

export const BASIC_JERSEYS: readonly JerseyStyle[] = [
  { id: "jersey-red", name: "Red", baseColor: "#D52B1E", stripes: [] },
  { id: "jersey-sky-blue", name: "Sky Blue", baseColor: "#55B7E8", stripes: [] },
  { id: "jersey-navy", name: "Navy", baseColor: "#18345A", stripes: [] },
  { id: "jersey-orange", name: "Orange", baseColor: "#C46E4A", stripes: [] },
  { id: "jersey-green", name: "Green", baseColor: "#16834A", stripes: [] },
  { id: "jersey-yellow", name: "Yellow", baseColor: "#F2CE36", stripes: [] },
  { id: "jersey-black", name: "Black", baseColor: "#202323", stripes: [] },
  { id: "jersey-white", name: "White", baseColor: "#F4F1E8", stripes: [] },
  { id: "jersey-pink", name: "Pink", baseColor: "#E66E9A", stripes: [] },
  { id: "jersey-purple", name: "Purple", baseColor: "#70449B", stripes: [] },
];

export const SPECIAL_JERSEYS: readonly JerseyStyle[] = [
  {
    id: "world-champion",
    name: "World Champion",
    baseColor: "#FFFFFF",
    stripes: [
      { color: "#0085C7", top: 0.27, height: 0.09 },
      { color: "#DF0024", top: 0.37, height: 0.09 },
      { color: "#000000", top: 0.47, height: 0.09 },
      { color: "#F4C300", top: 0.57, height: 0.09 },
      { color: "#009F3D", top: 0.67, height: 0.09 },
    ],
  },
  {
    id: "european-champion",
    name: "European Champion",
    baseColor: "#FFFFFF",
    stripes: [
      { color: "#003399", top: 0.34, height: 0.25 },
      { color: "#FFCC00", top: 0.61, height: 0.08 },
    ],
  },
  {
    id: "belgian-champion",
    name: "Belgian Champion",
    baseColor: "#F4F1E8",
    stripes: [
      { color: "#111111", top: 0.32, height: 0.16 },
      { color: "#FDDA24", top: 0.49, height: 0.16 },
      { color: "#EF3340", top: 0.66, height: 0.16 },
    ],
  },
  {
    id: "dutch-champion",
    name: "Dutch Champion",
    baseColor: "#FFFFFF",
    stripes: [
      { color: "#AE1C28", top: 0.32, height: 0.16 },
      { color: "#FFFFFF", top: 0.49, height: 0.16 },
      { color: "#21468B", top: 0.66, height: 0.16 },
    ],
  },
  {
    id: "french-champion",
    name: "French Champion",
    baseColor: "#FFFFFF",
    stripes: [
      { color: "#002395", top: 0.32, height: 0.16 },
      { color: "#FFFFFF", top: 0.49, height: 0.16 },
      { color: "#ED2939", top: 0.66, height: 0.16 },
    ],
  },
  {
    id: "swiss-champion",
    name: "Swiss Champion",
    baseColor: "#D52B1E",
    stripes: [],
    emblem: { type: "cross", color: "#FFFFFF" },
  },
  {
    id: "us-champion",
    name: "US Champion",
    baseColor: "#002868",
    stripes: [
      { color: "#BF0A30", top: 0.34, height: 0.14 },
      { color: "#FFFFFF", top: 0.49, height: 0.14 },
      { color: "#BF0A30", top: 0.64, height: 0.14 },
    ],
  },
  {
    id: "italian-champion",
    name: "Italian Champion",
    baseColor: "#FFFFFF",
    stripes: [
      { color: "#009246", top: 0.32, height: 0.16 },
      { color: "#FFFFFF", top: 0.49, height: 0.16 },
      { color: "#CE2B37", top: 0.66, height: 0.16 },
    ],
  },
];

export const PANTS_COLORS: readonly ColorOption[] = [
  { id: "pants-black", name: "Classic Black", color: "#293B35" },
  { id: "pants-navy", name: "Dark Navy", color: "#1C2D45" },
  { id: "pants-charcoal", name: "Charcoal", color: "#3B4740" },
  { id: "pants-white", name: "White", color: "#F4F1E8" },
  { id: "pants-red", name: "Red", color: "#D52B1E" },
  { id: "pants-blue", name: "Blue", color: "#2764A5" },
];

export const HELMET_COLORS: readonly ColorOption[] = [
  { id: "helmet-white", name: "White", color: "#F4F1E8" },
  { id: "helmet-black", name: "Matte Black", color: "#202323" },
  { id: "helmet-red", name: "Red", color: "#D52B1E" },
  { id: "helmet-neon-yellow", name: "Neon Yellow", color: "#E8F21A" },
  { id: "helmet-sky-blue", name: "Sky Blue", color: "#55B7E8" },
  { id: "helmet-orange", name: "Orange", color: "#B96444" },
  { id: "helmet-champion-gold", name: "Champion Gold", color: "#D5A82F" },
];

export const GLASSES_COLORS: readonly ColorOption[] = [
  { id: "glasses-smoke", name: "Dark Smoke", color: "#283B34" },
  { id: "glasses-gold", name: "Gold Mirror", color: "#D8AD42" },
  { id: "glasses-blue", name: "Blue Iridium", color: "#36A5D2" },
  { id: "glasses-neon-pink", name: "Neon Pink", color: "#E94C9B" },
  { id: "glasses-clear", name: "Clear / Silver", color: "#D4DEE0" },
];

export const FRAME_COLORS: readonly ColorOption[] = [
  { id: "frame-carbon", name: "Matte Carbon Black", color: "#202323" },
  { id: "frame-white", name: "Gloss White", color: "#F4F1E8" },
  { id: "frame-belgian-blue", name: "Belgian Sky Blue", color: "#55B7E8" },
  { id: "frame-red", name: "Racing Red", color: "#D52B1E" },
  { id: "frame-neon-orange", name: "Neon Orange", color: "#F07824" },
  { id: "frame-celeste", name: "Celeste Teal", color: "#66C7B5" },
  { id: "frame-emerald", name: "Emerald Green", color: "#16834A" },
  { id: "frame-titanium", name: "Titanium Silver", color: "#AEB8B4" },
  { id: "frame-hot-pink", name: "Hot Pink", color: "#E94C9B" },
  { id: "frame-royal-blue", name: "Royal Blue", color: "#21468B" },
];

export const SPECIAL_FRAME_PAINTS: readonly SpecialFramePaint[] = [
  {
    id: "world-champ-frame",
    name: "World Champ Frame",
    baseColor: "#FFFFFF",
    accentColors: ["#0085C7", "#DF0024", "#000000", "#F4C300", "#009F3D"],
  },
  {
    id: "gold-champion-frame",
    name: "Gold Champion Frame",
    baseColor: "#D5A528",
    accentColors: [],
    forkColor: "#202323",
  },
  {
    id: "stealth-mud-frame",
    name: "Stealth Mud Frame",
    baseColor: "#202323",
    accentColors: ["#E8F21A"],
  },
];

export const WHEEL_TIRE_PRESETS: readonly WheelTirePreset[] = [
  { id: "wheels-classic-black", name: "Classic Black Rims + Black Tires", rimColor: "#202323", tireColor: "#202323" },
  { id: "wheels-carbon-gumwall", name: "Deep Carbon Rims + Tan / Gumwall Cross Tires", rimColor: "#202323", tireColor: "#B98250" },
  { id: "wheels-silver-alloy", name: "Silver Alloy Rims + Black Tires", rimColor: "#C3CBC8", tireColor: "#202323" },
  { id: "wheels-white-gumwall", name: "White Aero Rims + Gumwall Tires", rimColor: "#F4F1E8", tireColor: "#B98250" },
  { id: "wheels-gold-accent", name: "Gold Accent Rims + Black Tires", rimColor: "#D5A528", tireColor: "#202323" },
];

export const BAR_TAPE_COLORS: readonly ColorOption[] = [
  { id: "tape-black", name: "Black", color: "#202323" },
  { id: "tape-white", name: "White", color: "#F4F1E8" },
  { id: "tape-red", name: "Red", color: "#D52B1E" },
  { id: "tape-neon-yellow", name: "Neon Yellow", color: "#E8F21A" },
  { id: "tape-celeste", name: "Celeste Teal", color: "#66C7B5" },
  { id: "tape-sky-blue", name: "Sky Blue", color: "#55B7E8" },
];

export const DEFAULT_RIDER_CUSTOMIZATION: RiderCustomization = {
  jersey: "jersey-orange",
  pants: "pants-black",
  helmet: "helmet-orange",
  glasses: "glasses-smoke",
};

export const DEFAULT_BIKE_CUSTOMIZATION: BikeCustomization = {
  frameColor: "frame-carbon",
  specialPaint: "none",
  wheels: "wheels-classic-black",
  barTape: "tape-black",
};

export const DEFAULT_CUSTOMIZATION: Customization = {
  rider: DEFAULT_RIDER_CUSTOMIZATION,
  bike: DEFAULT_BIKE_CUSTOMIZATION,
};

export function getJerseyStyle(id: string): JerseyStyle {
  return (
    BASIC_JERSEYS.find((jersey) => jersey.id === id) ??
    SPECIAL_JERSEYS.find((jersey) => jersey.id === id) ??
    BASIC_JERSEYS[0]!
  );
}

export function getColorOption(options: readonly ColorOption[], id: string): ColorOption {
  return options.find((option) => option.id === id) ?? options[0]!;
}

export function getBikeFrameAppearance(customization: BikeCustomization): BikeFrameAppearance {
  if (customization.specialPaint !== "none") {
    const special = SPECIAL_FRAME_PAINTS.find((paint) => paint.id === customization.specialPaint);
    if (special) return special;
  }
  return {
    baseColor: getColorOption(FRAME_COLORS, customization.frameColor).color,
    accentColors: [],
  };
}

export function getWheelTirePreset(id: string): WheelTirePreset {
  return WHEEL_TIRE_PRESETS.find((preset) => preset.id === id) ?? WHEEL_TIRE_PRESETS[0]!;
}

export function isRiderCustomization(value: unknown): value is RiderCustomization {
  if (!value || typeof value !== "object") return false;
  const customization = value as Record<string, unknown>;
  return (
    typeof customization.jersey === "string" &&
    [...BASIC_JERSEYS, ...SPECIAL_JERSEYS].some((option) => option.id === customization.jersey) &&
    typeof customization.pants === "string" &&
    PANTS_COLORS.some((option) => option.id === customization.pants) &&
    typeof customization.helmet === "string" &&
    HELMET_COLORS.some((option) => option.id === customization.helmet) &&
    typeof customization.glasses === "string" &&
    GLASSES_COLORS.some((option) => option.id === customization.glasses)
  );
}

export function isBikeCustomization(value: unknown): value is BikeCustomization {
  if (!value || typeof value !== "object") return false;
  const customization = value as Record<string, unknown>;
  return (
    typeof customization.frameColor === "string" &&
    FRAME_COLORS.some((option) => option.id === customization.frameColor) &&
    typeof customization.specialPaint === "string" &&
    (customization.specialPaint === "none" ||
      SPECIAL_FRAME_PAINTS.some((option) => option.id === customization.specialPaint)) &&
    typeof customization.wheels === "string" &&
    WHEEL_TIRE_PRESETS.some((option) => option.id === customization.wheels) &&
    typeof customization.barTape === "string" &&
    BAR_TAPE_COLORS.some((option) => option.id === customization.barTape)
  );
}

export function isCustomization(value: unknown): value is Customization {
  if (!value || typeof value !== "object") return false;
  const customization = value as Record<string, unknown>;
  return isRiderCustomization(customization.rider) && isBikeCustomization(customization.bike);
}

function parseSavedCustomization(stored: string): Customization | null {
  try {
    const parsed: unknown = JSON.parse(stored);
    if (isCustomization(parsed)) return parsed;
    console.warn("Saved customization is invalid; using the default kit.");
  } catch (error) {
    console.warn("Saved customization could not be parsed; using the default kit.", error);
  }
  return null;
}

export function loadCustomization(): Customization {
  let stored: string | null;
  try {
    stored = window.localStorage.getItem(CUSTOMIZATION_STORAGE_KEY);
  } catch (error) {
    console.error("Could not load customization from local storage.", error);
    return {
      rider: { ...DEFAULT_RIDER_CUSTOMIZATION },
      bike: { ...DEFAULT_BIKE_CUSTOMIZATION },
    };
  }
  if (stored !== null) {
    const customization = parseSavedCustomization(stored);
    if (customization) return customization;
  }

  let legacyStored: string | null;
  try {
    legacyStored = window.localStorage.getItem(LEGACY_RIDER_CUSTOMIZATION_STORAGE_KEY);
  } catch (error) {
    console.error("Could not load legacy rider customization from local storage.", error);
    legacyStored = null;
  }
  if (legacyStored !== null) {
    try {
      const legacyRider: unknown = JSON.parse(legacyStored);
      if (isRiderCustomization(legacyRider)) {
        return {
          rider: legacyRider,
          bike: { ...DEFAULT_BIKE_CUSTOMIZATION },
        };
      }
      console.warn("Legacy rider customization is invalid; using the default kit.");
    } catch (error) {
      console.warn("Legacy rider customization could not be parsed; using the default kit.", error);
    }
  }
  return {
    rider: { ...DEFAULT_RIDER_CUSTOMIZATION },
    bike: { ...DEFAULT_BIKE_CUSTOMIZATION },
  };
}

export function saveCustomization(customization: Customization): void {
  window.localStorage.setItem(CUSTOMIZATION_STORAGE_KEY, JSON.stringify(customization));
}
