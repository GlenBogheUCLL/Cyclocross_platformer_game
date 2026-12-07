import type { Body } from "matter-js";
import {
  BAR_TAPE_COLORS,
  DEFAULT_RIDER_CUSTOMIZATION,
  DEFAULT_BIKE_CUSTOMIZATION,
  GLASSES_COLORS,
  HELMET_COLORS,
  PANTS_COLORS,
  getColorOption,
  getBikeFrameAppearance,
  getWheelTirePreset,
  getJerseyStyle,
  type BikeCustomization,
  type Customization,
  type JerseyStyle,
} from "../config/customizationConfig";
import { getTheme } from "../config/themeConfig";
import { getWeather, mixHexColors } from "../config/weatherConfig";
import type { GameSnapshot, RaceThemeId, TerrainPoint, TerrainZone, WeatherId, WeatherParticleEffect } from "./types";

const TWO_PI = Math.PI * 2;
const RUNNER_VISUAL_SCALE = 0.9;
const RIDER_SKIN = "#e4d3a1";
const BIOME_TRANSITION_MS = 2000;

function parseCssColor(color: string): [number, number, number, number] {
  const hexMatch = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color.trim());
  if (hexMatch) {
    const raw = hexMatch[1]!;
    const full = raw.length === 3 ? raw.split("").map((ch) => ch + ch).join("") : raw;
    const value = Number.parseInt(full, 16);
    return [(value >> 16) & 255, (value >> 8) & 255, value & 255, 1];
  }
  const rgbMatch = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)$/i.exec(color.trim());
  if (rgbMatch) {
    return [
      Number(rgbMatch[1]),
      Number(rgbMatch[2]),
      Number(rgbMatch[3]),
      rgbMatch[4] === undefined ? 1 : Number(rgbMatch[4]),
    ];
  }
  throw new Error(`Unsupported color format in renderer transition: ${color}`);
}

function lerpColor(from: string, to: string, t: number): string {
  if (t <= 0) return from;
  if (t >= 1) return to;
  const [r1, g1, b1, a1] = parseCssColor(from);
  const [r2, g2, b2, a2] = parseCssColor(to);
  const r = Math.round(r1 + (r2 - r1) * t);
  const g = Math.round(g1 + (g2 - g1) * t);
  const b = Math.round(b1 + (b2 - b1) * t);
  const a = a1 + (a2 - a1) * t;
  return `rgba(${r}, ${g}, ${b}, ${a.toFixed(3)})`;
}

function smoothstep(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return clamped * clamped * (3 - 2 * clamped);
}

type RiderPreviewMode = "bike" | "running";

interface FrameTube {
  start: { x: number; y: number };
  end: { x: number; y: number };
}

function drawFrameAccentBands(
  ctx: CanvasRenderingContext2D,
  tubes: readonly FrameTube[],
  colors: readonly string[],
): void {
  if (colors.length === 0) return;
  ctx.save();
  ctx.lineWidth = 2;
  ctx.lineCap = "butt";
  for (const tube of tubes) {
    const dx = tube.end.x - tube.start.x;
    const dy = tube.end.y - tube.start.y;
    const length = Math.hypot(dx, dy);
    if (length === 0) continue;
    const acrossX = (-dy / length) * 2.8;
    const acrossY = (dx / length) * 2.8;
    colors.forEach((color, index) => {
      const progress = (index + 1) / (colors.length + 1);
      const centerX = tube.start.x + dx * progress;
      const centerY = tube.start.y + dy * progress;
      ctx.strokeStyle = color;
      ctx.beginPath();
      ctx.moveTo(centerX - acrossX, centerY - acrossY);
      ctx.lineTo(centerX + acrossX, centerY + acrossY);
      ctx.stroke();
    });
  }
  ctx.restore();
}

function drawJerseySegment(
  ctx: CanvasRenderingContext2D,
  start: { x: number; y: number },
  end: { x: number; y: number },
  jersey: JerseyStyle,
  width: number,
): void {
  const length = Math.hypot(end.x - start.x, end.y - start.y);
  if (length === 0) return;

  ctx.save();
  ctx.translate(start.x, start.y);
  ctx.rotate(Math.atan2(end.y - start.y, end.x - start.x) - Math.PI / 2);
  const halfWidth = width / 2;
  ctx.beginPath();
  ctx.moveTo(-halfWidth, -1);
  ctx.lineTo(halfWidth, -1);
  ctx.lineTo(halfWidth, length + 1);
  ctx.lineTo(-halfWidth, length + 1);
  ctx.closePath();
  ctx.fillStyle = jersey.baseColor;
  ctx.fill();
  ctx.save();
  ctx.clip();
  for (const stripe of jersey.stripes) {
    ctx.fillStyle = stripe.color;
    ctx.fillRect(-halfWidth - 1, stripe.top * length, width + 2, stripe.height * length);
  }
  if (jersey.emblem?.type === "cross") {
    ctx.fillStyle = jersey.emblem.color;
    ctx.fillRect(-width * 0.12, length * 0.38, width * 0.24, length * 0.24);
    ctx.fillRect(-width * 0.32, length * 0.46, width * 0.64, length * 0.08);
  }
  ctx.restore();
  ctx.restore();
}

function drawRunningJersey(
  ctx: CanvasRenderingContext2D,
  y: number,
  jersey: JerseyStyle,
): void {
  ctx.beginPath();
  ctx.moveTo(-8, y - 14);
  ctx.quadraticCurveTo(-11, y - 25, -8, y - 52);
  ctx.lineTo(7, y - 52);
  ctx.quadraticCurveTo(11, y - 27, 9, y - 14);
  ctx.closePath();
  ctx.fillStyle = jersey.baseColor;
  ctx.fill();
  ctx.save();
  ctx.clip();
  for (const stripe of jersey.stripes) {
    ctx.fillStyle = stripe.color;
    ctx.fillRect(-14, y - 52 + stripe.top * 38, 28, stripe.height * 38);
  }
  if (jersey.emblem?.type === "cross") {
    ctx.fillStyle = jersey.emblem.color;
    ctx.fillRect(-2, y - 38, 4, 17);
    ctx.fillRect(-6, y - 32, 12, 4);
  }
  ctx.restore();
}

function drawHelmetAndGlasses(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  helmetColor: string,
  glassesColor: string,
): void {
  ctx.fillStyle = RIDER_SKIN;
  ctx.beginPath();
  ctx.arc(x, y, 8, 0, TWO_PI);
  ctx.fill();
  ctx.fillStyle = helmetColor;
  ctx.beginPath();
  ctx.ellipse(x, y - 3, 8, 5, -0.08, Math.PI, TWO_PI);
  ctx.fill();
  ctx.fillRect(x - 6, y - 7, 14, 3);
  ctx.fillStyle = glassesColor;
  ctx.fillRect(x + 2, y - 1, 8, 3);
  ctx.fillRect(x + 1, y - 2, 2, 1);
}

export class Renderer {
  private readonly context: CanvasRenderingContext2D;
  private dpr = 1;
  private width = 0;
  private height = 0;
  private customization: Customization = {
    rider: { ...DEFAULT_RIDER_CUSTOMIZATION },
    bike: { ...DEFAULT_BIKE_CUSTOMIZATION },
  };
  private currentAtmosphere: { theme: RaceThemeId; weather: WeatherId } | null = null;
  private atmosphereTransition: {
    fromTheme: RaceThemeId;
    fromWeather: WeatherId;
    toTheme: RaceThemeId;
    toWeather: WeatherId;
    startTime: number;
  } | null = null;

  constructor(private readonly canvas: HTMLCanvasElement) {
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) throw new Error("Unable to create a 2D canvas context.");
    this.context = context;
    this.resize();
    window.addEventListener("resize", this.resize);
  }

  render(game: GameSnapshot): void {
    const ctx = this.context;
    const width = game.width;
    this.updateAtmosphereTransition(game);
    this.drawSky(game);
    this.drawParallax(game);

    ctx.save();
    ctx.translate(-game.cameraX, -game.cameraY);
    this.drawCourse(game);
    this.drawCourseDetails(game.zones, game.cameraX, width);
    this.drawCheckpoints(game);
    this.drawCollectibles(game);
    this.drawObstacles(game);
    this.drawBeerHazards(game);
    this.drawStartAndFinish(game);
    this.drawBike(game);
    ctx.restore();

    this.drawSpeedEffects(game);
    this.drawWeatherParticles(game);
    this.drawGrain();
    this.drawBeerSplash(game);
  }

  private updateAtmosphereTransition(game: GameSnapshot): void {
    if (
      !this.currentAtmosphere ||
      !game.endlessMode ||
      game.phase === "home" ||
      game.phase === "countdown" ||
      game.elapsed < 0.05
    ) {
      this.currentAtmosphere = { theme: game.theme, weather: game.weather };
      this.atmosphereTransition = null;
      return;
    }

    if (
      this.currentAtmosphere.theme !== game.theme ||
      this.currentAtmosphere.weather !== game.weather
    ) {
      this.atmosphereTransition = {
        fromTheme: this.currentAtmosphere.theme,
        fromWeather: this.currentAtmosphere.weather,
        toTheme: game.theme,
        toWeather: game.weather,
        startTime: performance.now(),
      };
      this.currentAtmosphere = { theme: game.theme, weather: game.weather };
    }

    if (
      this.atmosphereTransition &&
      performance.now() - this.atmosphereTransition.startTime >= BIOME_TRANSITION_MS
    ) {
      this.atmosphereTransition = null;
    }
  }

  private getAtmosphereBlend(game: GameSnapshot): {
    fromTheme: RaceThemeId;
    toTheme: RaceThemeId;
    fromWeather: WeatherId;
    toWeather: WeatherId;
    t: number;
  } {
    if (!this.atmosphereTransition) {
      return {
        fromTheme: game.theme,
        toTheme: game.theme,
        fromWeather: game.weather,
        toWeather: game.weather,
        t: 1,
      };
    }
    const elapsed = performance.now() - this.atmosphereTransition.startTime;
    return {
      fromTheme: this.atmosphereTransition.fromTheme,
      toTheme: this.atmosphereTransition.toTheme,
      fromWeather: this.atmosphereTransition.fromWeather,
      toWeather: this.atmosphereTransition.toWeather,
      t: smoothstep(elapsed / BIOME_TRANSITION_MS),
    };
  }

  setCustomization(customization: Customization): void {
    this.customization = {
      rider: { ...customization.rider },
      bike: { ...customization.bike },
    };
  }

  renderCustomizationPreview(
    canvas: HTMLCanvasElement,
    customization: Customization,
    mode: RiderPreviewMode,
  ): void {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Unable to create the rider preview canvas context.");
    const bounds = canvas.getBoundingClientRect();
    const width = Math.max(1, bounds.width || canvas.width);
    const height = Math.max(1, bounds.height || canvas.height);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const background = ctx.createLinearGradient(0, 0, 0, height);
    background.addColorStop(0, "#dbe0ce");
    background.addColorStop(1, "#9eac99");
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = "rgba(35, 53, 43, 0.12)";
    ctx.fillRect(0, height * 0.78, width, height * 0.22);

    ctx.save();
    ctx.translate(width * 0.5, height * 0.78);
    if (mode === "bike") {
      this.drawPreviewBike(ctx, customization);
    } else {
      this.drawPreviewRunner(ctx, customization);
    }
    ctx.restore();
  }

  private drawPreviewBike(
    ctx: CanvasRenderingContext2D,
    customization: Customization,
  ): void {
    const rear = { x: -92, y: -4 };
    const front = { x: 92, y: -4 };
    const crank = { x: 0, y: -4 };
    const seat = { x: -31, y: -50 };
    const handle = { x: 48, y: -57 };
    this.drawWheelAt(rear.x, rear.y, 0, customization.bike, ctx, 33);
    this.drawWheelAt(front.x, front.y, 0, customization.bike, ctx, 33);
    this.drawBikeFrame(rear, front, crank, seat, handle, 0, ctx, customization.bike);

    const jersey = getJerseyStyle(customization.rider.jersey);
    const pants = getColorOption(PANTS_COLORS, customization.rider.pants).color;
    const helmet = getColorOption(HELMET_COLORS, customization.rider.helmet).color;
    const glasses = getColorOption(GLASSES_COLORS, customization.rider.glasses).color;
    const hip = { x: -28, y: -52 };
    const shoulder = { x: 26, y: -110 };
    drawJerseySegment(ctx, shoulder, hip, jersey, 20);
    ctx.strokeStyle = jersey.baseColor;
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(shoulder.x, shoulder.y);
    ctx.lineTo(42, -75);
    ctx.lineTo(handle.x, handle.y);
    ctx.stroke();
    ctx.fillStyle = pants;
    ctx.fillRect(hip.x - 12, hip.y - 7, 24, 15);
    ctx.strokeStyle = pants;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(hip.x, hip.y);
    ctx.lineTo(-2, -25);
    ctx.lineTo(crank.x, crank.y);
    ctx.moveTo(hip.x - 2, hip.y + 2);
    ctx.lineTo(-34, -22);
    ctx.lineTo(crank.x - 5, crank.y + 2);
    ctx.stroke();
    drawHelmetAndGlasses(ctx, 40, -114, helmet, glasses);
  }

  private drawPreviewRunner(
    ctx: CanvasRenderingContext2D,
    customization: Customization,
  ): void {
    const rear = { x: 27, y: -81 };
    const front = { x: 129, y: -81 };
    const crank = { x: 82, y: -81 };
    const seat = { x: 63, y: -118 };
    const handle = { x: 114, y: -118 };
    this.drawWheelAt(rear.x, rear.y, 0, customization.bike, ctx, 24);
    this.drawWheelAt(front.x, front.y, 0, customization.bike, ctx, 24);
    this.drawBikeFrame(rear, front, crank, seat, handle, 0, ctx, customization.bike);

    const jersey = getJerseyStyle(customization.rider.jersey);
    const pants = getColorOption(PANTS_COLORS, customization.rider.pants).color;
    const helmet = getColorOption(HELMET_COLORS, customization.rider.helmet).color;
    const glasses = getColorOption(GLASSES_COLORS, customization.rider.glasses).color;
    const shoulder = { x: -45, y: -116 };
    const hip = { x: -49, y: -66 };
    drawJerseySegment(ctx, shoulder, hip, jersey, 27);
    ctx.strokeStyle = jersey.baseColor;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(-44, -108);
    ctx.lineTo(-19, -119);
    ctx.lineTo(2, -133);
    ctx.stroke();

    ctx.fillStyle = pants;
    ctx.beginPath();
    ctx.moveTo(-61, -70);
    ctx.lineTo(-38, -70);
    ctx.lineTo(-33, -55);
    ctx.lineTo(-52, -51);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = pants;
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(-48, -54);
    ctx.lineTo(-62, -27);
    ctx.lineTo(-76, -2);
    ctx.moveTo(-47, -54);
    ctx.lineTo(-31, -27);
    ctx.lineTo(-18, -2);
    ctx.stroke();
    ctx.strokeStyle = "#263832";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-82, -1);
    ctx.lineTo(-65, -1);
    ctx.moveTo(-24, -1);
    ctx.lineTo(-7, -1);
    ctx.stroke();
    drawHelmetAndGlasses(ctx, -43, -133, helmet, glasses);
  }

  private readonly resize = (): void => {
    const rect = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.width = Math.max(1, rect.width);
    this.height = Math.max(1, rect.height);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.context.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  };

  private drawSky(game: GameSnapshot): void {
    const ctx = this.context;
    const blend = this.getAtmosphereBlend(game);
    const fromBg = getTheme(blend.fromTheme).background;
    const toBg = getTheme(blend.toTheme).background;
    const sky = ctx.createLinearGradient(0, 0, 0, game.height);
    sky.addColorStop(0, lerpColor(fromBg.sky[0], toBg.sky[0], blend.t));
    sky.addColorStop(0.46, lerpColor(fromBg.sky[1], toBg.sky[1], blend.t));
    sky.addColorStop(0.72, lerpColor(fromBg.sky[2], toBg.sky[2], blend.t));
    sky.addColorStop(1, lerpColor(fromBg.sky[3], toBg.sky[3], blend.t));
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, game.width, game.height);

    const fromWeather = getWeather(blend.fromWeather).visual;
    const toWeather = getWeather(blend.toWeather).visual;
    ctx.fillStyle = lerpColor(fromWeather.skyTint, toWeather.skyTint, blend.t);
    ctx.fillRect(0, 0, game.width, game.height);
    ctx.fillStyle = lerpColor(fromWeather.skyOverlay, toWeather.skyOverlay, blend.t);
    ctx.fillRect(0, 0, game.width, game.height);

    const nightAlpha = (fromBg.nightLighting ? 1 - blend.t : 0) + (toBg.nightLighting ? blend.t : 0);
    const dayAlpha = 1 - nightAlpha;

    if (dayAlpha > 0.01 && (fromWeather.sunGlare || toWeather.sunGlare)) {
      const glareX = game.width * 0.73;
      const glareY = game.height * 0.22;
      const fromGlare = fromBg.nightLighting ? "rgba(255,229,153,0)" : (fromWeather.sunGlare ?? "rgba(255,229,153,0)");
      const toGlare = toBg.nightLighting ? "rgba(255,229,153,0)" : (toWeather.sunGlare ?? "rgba(255,229,153,0)");
      const glare = ctx.createRadialGradient(glareX, glareY, 8, glareX, glareY, game.height * 0.5);
      glare.addColorStop(0, lerpColor(fromGlare, toGlare, blend.t));
      glare.addColorStop(1, "rgba(255,229,153,0)");
      ctx.fillStyle = glare;
      ctx.fillRect(0, 0, game.width, game.height * 0.8);
    }

    const blendedGlow = lerpColor(fromBg.glow, toBg.glow, blend.t);
    if (nightAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = nightAlpha;
      this.drawFloodlights(game, blendedGlow);
      ctx.restore();
    }

    if (dayAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = dayAlpha;
      const glowX = game.width * 0.73;
      const glowY = game.height * 0.22;
      const glow = ctx.createRadialGradient(glowX, glowY, 2, glowX, glowY, game.height * 0.48);
      glow.addColorStop(0, blendedGlow);
      glow.addColorStop(1, "rgba(255,244,204,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, game.width, game.height * 0.78);

      ctx.fillStyle = "rgba(255,255,255,.25)";
      ctx.beginPath();
      ctx.ellipse(glowX, glowY, 31, 31, 0, 0, TWO_PI);
      ctx.fill();
      ctx.fillStyle = "#fff1c8";
      ctx.beginPath();
      ctx.ellipse(glowX, glowY, 18, 18, 0, 0, TWO_PI);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawParallax(game: GameSnapshot): void {
    const ctx = this.context;
    const blend = this.getAtmosphereBlend(game);
    const fromBg = getTheme(blend.fromTheme).background;
    const toBg = getTheme(blend.toTheme).background;
    const horizon = game.height * 0.61;
    this.drawRidge(game, horizon - 52, 0.14, lerpColor(fromBg.distantRidge, toBg.distantRidge, blend.t), 105, 290);
    this.drawRidge(game, horizon - 18, 0.24, lerpColor(fromBg.middleRidge, toBg.middleRidge, blend.t), 78, 235);
    this.drawRidge(game, horizon + 16, 0.38, lerpColor(fromBg.nearRidge, toBg.nearRidge, blend.t), 56, 170);
    this.drawTreeLine(game, horizon + 40, blend);
    ctx.fillStyle = lerpColor(fromBg.horizonWash, toBg.horizonWash, blend.t);
    ctx.fillRect(0, horizon + 30, game.width, game.height - horizon - 30);
  }

  private drawRidge(game: GameSnapshot, baseline: number, parallax: number, color: string, amplitude: number, period: number): void {
    const ctx = this.context;
    const start = Math.floor(game.cameraX * parallax / period) * period - period;
    ctx.beginPath();
    ctx.moveTo(0, game.height);
    for (let x = start; x <= game.cameraX * parallax + game.width + period; x += period / 2) {
      const screenX = x - game.cameraX * parallax;
      const wave = Math.sin(x / 188) * 0.52 + Math.sin(x / 77) * 0.12;
      ctx.lineTo(screenX, baseline - wave * amplitude);
    }
    ctx.lineTo(game.width, game.height);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }

  private drawTreeLine(
    game: GameSnapshot,
    baseline: number,
    blend: { fromTheme: RaceThemeId; toTheme: RaceThemeId; t: number },
  ): void {
    const ctx = this.context;
    const fromBg = getTheme(blend.fromTheme).background;
    const toBg = getTheme(blend.toTheme).background;
    const trunkColor = lerpColor(fromBg.treeTrunk, toBg.treeTrunk, blend.t);
    const canopyColor = lerpColor(fromBg.treeCanopy, toBg.treeCanopy, blend.t);
    const snowAlpha = (fromBg.snowfall ? 1 - blend.t : 0) + (toBg.snowfall ? blend.t : 0);
    const start = Math.floor(game.cameraX * 0.54 / 76) * 76 - 76;
    for (let x = start; x < game.cameraX * 0.54 + game.width + 90; x += 76) {
      const screenX = x - game.cameraX * 0.54;
      const height = 45 + (Math.sin(x * 0.071) + 1) * 27;
      ctx.fillStyle = trunkColor;
      ctx.fillRect(screenX - 2, baseline - height * 0.25, 4, height * 0.55);
      ctx.fillStyle = canopyColor;
      ctx.beginPath();
      ctx.moveTo(screenX, baseline - height);
      ctx.lineTo(screenX - height * 0.34, baseline - height * 0.2);
      ctx.lineTo(screenX + height * 0.31, baseline - height * 0.2);
      ctx.closePath();
      ctx.fill();
      if (snowAlpha > 0.01) {
        ctx.fillStyle = `rgba(255,255,255,${(0.82 * snowAlpha).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(screenX, baseline - height);
        ctx.lineTo(screenX - height * 0.12, baseline - height * 0.61);
        ctx.lineTo(screenX + height * 0.12, baseline - height * 0.61);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = "rgba(208,219,164,.18)";
      ctx.beginPath();
      ctx.arc(screenX - height * 0.08, baseline - height * 0.65, 8, 0, TWO_PI);
      ctx.fill();
    }
  }

  private drawFloodlights(game: GameSnapshot, glowColor: string): void {
    const ctx = this.context;
    const spacing = 520;
    const first = Math.floor(game.cameraX / spacing) * spacing - spacing;
    const baseY = game.height * 0.68;

    for (let worldX = first; worldX < game.cameraX + game.width + spacing; worldX += spacing) {
      const screenX = worldX - game.cameraX;
      const lampY = game.height * (0.18 + (Math.sin(worldX * 0.013) + 1) * 0.025);
      const glow = ctx.createRadialGradient(screenX, lampY, 2, screenX, lampY, game.height * 0.48);
      glow.addColorStop(0, glowColor);
      glow.addColorStop(1, "rgba(255,239,190,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(screenX - game.height * 0.48, 0, game.height * 0.96, baseY);

      ctx.strokeStyle = "rgba(169,185,173,.68)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(screenX, baseY);
      ctx.lineTo(screenX, lampY + 9);
      ctx.lineTo(screenX + 16, lampY + 9);
      ctx.stroke();
      ctx.fillStyle = "#fff4d2";
      ctx.fillRect(screenX + 12, lampY + 5, 9, 7);
    }
  }

  private drawWeatherParticles(game: GameSnapshot): void {
    const blend = this.getAtmosphereBlend(game);
    const fromEffect = getWeather(blend.fromWeather).visual.particleEffect;
    const toEffect = getWeather(blend.toWeather).visual.particleEffect;
    if (blend.t < 1 && fromEffect !== toEffect) {
      this.drawParticleEffect(game, fromEffect, 1 - blend.t);
      this.drawParticleEffect(game, toEffect, blend.t);
      return;
    }
    this.drawParticleEffect(game, toEffect, 1);
  }

  private drawParticleEffect(
    game: GameSnapshot,
    effect: WeatherParticleEffect,
    alpha: number,
  ): void {
    if (effect === "NONE" || alpha <= 0.01) return;
    const ctx = this.context;
    const width = game.width + 20;
    const time = performance.now() / 1000;
    ctx.save();
    ctx.globalAlpha = alpha;
    if (effect === "RAIN") {
      ctx.strokeStyle = "rgba(218,232,240,.3)";
      ctx.lineWidth = 1;
      for (let index = 0; index < 54; index += 1) {
        const x = ((index * 139 + time * 220 - game.cameraX * 0.08) % width + width) % width - 10;
        const y = (index * 83 + time * (420 + index % 7 * 18)) % game.height;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - 5, y + 15);
        ctx.stroke();
      }
    } else if (effect === "SNOW") {
      ctx.fillStyle = "rgba(255,255,255,.58)";
      for (let index = 0; index < 48; index += 1) {
        const x = ((index * 137 - game.cameraX * 0.22 + time * 16) % width + width) % width - 10;
        const y = (index * 83 + time * (18 + index % 12)) % game.height;
        ctx.beginPath();
        ctx.arc(x, y, index % 5 === 0 ? 2 : 1, 0, TWO_PI);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = "rgba(232,239,231,.045)";
      for (let index = 0; index < 5; index += 1) {
        const x = ((index * 307 + time * (8 + index * 2)) % (game.width + 180)) - 90;
        const y = game.height * (0.57 + index * 0.075);
        ctx.beginPath();
        ctx.ellipse(x, y, 150, 18 + index * 3, 0, 0, TWO_PI);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private drawCourse(game: GameSnapshot): void {
    const ctx = this.context;
    const { width, cameraX } = game;
    const left = cameraX - 250;
    const right = cameraX + width + 250;
    const tintedSurface = (zone: TerrainZone, surfaceId: keyof ReturnType<typeof getTheme>["surfaceColors"]) => {
      const palette = getTheme(zone.themeId ?? game.theme).surfaceColors;
      const weather = getWeather(zone.weatherId ?? game.weather).visual;
      const surface = palette[surfaceId];
      return {
        color: mixHexColors(surface.color, weather.surfaceColorTints[surfaceId], weather.surfaceTintStrength),
        accent: mixHexColors(surface.accent, weather.surfaceColorTints[surfaceId], weather.surfaceTintStrength),
      };
    };
    for (const zone of game.zones) {
      if (zone.end < left || zone.start > right) continue;
      const surface = tintedSurface(zone, zone.surface);
      const gradient = ctx.createLinearGradient(0, zone.points[0]!.y, 0, this.height + 600);
      gradient.addColorStop(0, surface.color);
      gradient.addColorStop(0.12, this.shade(surface.color, -18));
      gradient.addColorStop(1, this.shade(surface.color, -44));
      if (zone.underlay) {
        const underlaySurface = tintedSurface(zone, zone.underlay.surface);
        const underlayGradient = ctx.createLinearGradient(0, zone.underlay.points[0]!.y, 0, this.height + 600);
        underlayGradient.addColorStop(0, underlaySurface.color);
        underlayGradient.addColorStop(0.12, this.shade(underlaySurface.color, -18));
        underlayGradient.addColorStop(1, this.shade(underlaySurface.color, -44));
        ctx.beginPath();
        ctx.moveTo(zone.underlay.points[0]!.x, zone.underlay.points[0]!.y);
        for (let i = 1; i < zone.underlay.points.length; i += 1) {
          const point = zone.underlay.points[i]!;
          ctx.lineTo(point.x, point.y);
        }
        ctx.lineTo(zone.underlay.points[zone.underlay.points.length - 1]!.x, this.height + 700);
        ctx.lineTo(zone.underlay.points[0]!.x, this.height + 700);
        ctx.closePath();
        ctx.fillStyle = underlayGradient;
        ctx.fill();
        ctx.strokeStyle = underlaySurface.accent;
        ctx.lineWidth = 5;
        ctx.beginPath();
        zone.underlay.points.forEach((point, index) => {
          if (index === 0) ctx.moveTo(point.x, point.y);
          else ctx.lineTo(point.x, point.y);
        });
        ctx.stroke();
      }

      ctx.beginPath();
      const visiblePoints = this.sampleZone(zone, left, right, zone.visualPoints ?? zone.points);
      if (visiblePoints.length < 2) continue;
      ctx.moveTo(visiblePoints[0]!.x, visiblePoints[0]!.y);
      for (let i = 1; i < visiblePoints.length; i += 1) {
        const point = visiblePoints[i]!;
        ctx.lineTo(point.x, point.y);
      }
      if (zone.surface === "wood") {
        for (let i = visiblePoints.length - 1; i >= 0; i -= 1) {
          const point = visiblePoints[i]!;
          ctx.lineTo(point.x, point.y + 18);
        }
      } else {
        ctx.lineTo(visiblePoints[visiblePoints.length - 1]!.x, this.height + 700);
        ctx.lineTo(visiblePoints[0]!.x, this.height + 700);
      }
      ctx.closePath();
      ctx.fillStyle = zone.surface === "wood" ? surface.color : gradient;
      ctx.fill();

      ctx.beginPath();
      visiblePoints.forEach((point, index) => {
        if (index === 0) ctx.moveTo(point.x, point.y);
        else ctx.lineTo(point.x, point.y);
      });
      ctx.strokeStyle = surface.accent;
      ctx.lineWidth = zone.surface === "mud" ? 6 : 8;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.stroke();
      ctx.strokeStyle = "rgba(35,42,32,.30)";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  private drawCourseDetails(zones: TerrainZone[], cameraX: number, width: number): void {
    const ctx = this.context;
    const start = Math.floor((cameraX - 100) / 88) * 88;
    for (let x = start; x < cameraX + width + 100; x += 88) {
      const zone = zones.find((item) => x >= item.start && x <= item.end);
      if (!zone) continue;
      const y = this.zoneHeight(zone, x);
      const seed = Math.sin(x * 12.9898) * 43758.5453;
      const noise = seed - Math.floor(seed);
      if (zone.underlay) {
        const groundY = this.pointsHeight(zone.underlay.points, x);
        ctx.strokeStyle = "rgba(198,218,156,.46)";
        ctx.lineWidth = 2;
        for (let blade = 0; blade < 4; blade += 1) {
          const bladeX = x + blade * 13 + noise * 8;
          ctx.beginPath();
          ctx.moveTo(bladeX, groundY + 2);
          ctx.lineTo(bladeX + (blade % 2 ? 3 : -2), groundY - 5 - noise * 6);
          ctx.stroke();
        }
      } else if (zone.surface === "mud") {
        ctx.strokeStyle = `rgba(218,184,128,${0.12 + noise * 0.16})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(x + noise * 24, y + 15 + noise * 18, 13 + noise * 15, 3, 0, 0, TWO_PI);
        ctx.stroke();
      } else if (zone.surface === "sand") {
        ctx.strokeStyle = "rgba(255,237,192,.35)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x, y + 16 + noise * 13);
        ctx.lineTo(x + 24 + noise * 25, y + 14 + noise * 14);
        ctx.stroke();
      } else if (zone.surface === "grass" || zone.surface === "hardpack") {
        ctx.strokeStyle = zone.surface === "grass" ? "rgba(198,218,156,.46)" : "rgba(255,231,186,.31)";
        ctx.lineWidth = 2;
        for (let blade = 0; blade < 4; blade += 1) {
          const bladeX = x + blade * 13 + noise * 8;
          ctx.beginPath();
          ctx.moveTo(bladeX, y + 2);
          ctx.lineTo(bladeX + (blade % 2 ? 3 : -2), y - 5 - noise * 6);
          ctx.stroke();
        }
      } else if (zone.surface === "rock") {
        ctx.fillStyle = `rgba(224,217,184,${0.18 + noise * 0.19})`;
        ctx.beginPath();
        ctx.moveTo(x, y + 6);
        ctx.lineTo(x + 9 + noise * 10, y + 2);
        ctx.lineTo(x + 14 + noise * 9, y + 8);
        ctx.closePath();
        ctx.fill();
      }
    }

    for (const zone of zones.filter((item) => item.surface === "stairs")) {
      const steps = zone.visualPoints ?? zone.points;
      for (let index = 2; index < steps.length - 2; index += 2) {
        const treadStart = steps[index - 1]!;
        const treadEnd = steps[index]!;
        const riserEnd = steps[index + 1]!;
        if (treadEnd.x < cameraX - 100 || treadStart.x > cameraX + width + 100) continue;

        ctx.strokeStyle = "rgba(237,221,177,.82)";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(treadStart.x, treadStart.y + 1);
        ctx.lineTo(treadEnd.x, treadEnd.y + 1);
        ctx.stroke();
        ctx.strokeStyle = "rgba(51,48,38,.56)";
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(riserEnd.x, treadEnd.y + 1);
        ctx.lineTo(riserEnd.x, riserEnd.y + 1);
        ctx.stroke();
      }
    }

    for (const zone of zones.filter((item) => item.surface === "wood")) {
      for (let x = Math.max(zone.start, cameraX - 100); x < Math.min(zone.end, cameraX + width + 100); x += 34) {
        const endX = Math.min(x + 30, zone.end);
        ctx.strokeStyle = "rgba(54,36,24,.55)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x, this.zoneHeight(zone, x) + 2);
        ctx.lineTo(endX, this.zoneHeight(zone, endX) + 2);
        ctx.stroke();
      }

      for (let x = Math.max(zone.start + 25, cameraX - 100); x < Math.min(zone.end, cameraX + width + 100); x += 100) {
        const y = this.zoneHeight(zone, x);
        ctx.strokeStyle = "#63452f";
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(x, y + 5);
        ctx.lineTo(x, y + 170);
        ctx.stroke();
        ctx.strokeStyle = "rgba(224,183,130,.32)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x - 12, y + 166);
        ctx.lineTo(x + 12, y + 166);
        ctx.stroke();
      }
    }
  }

  private drawCheckpoints(game: GameSnapshot): void {
    const ctx = this.context;
    for (const checkpoint of game.checkpoints) {
      if (checkpoint.x < game.cameraX - 100 || checkpoint.x > game.cameraX + game.width + 100) continue;
      const zone = game.zones.find((item) => checkpoint.x >= item.start && checkpoint.x <= item.end);
      if (!zone) continue;
      const y = this.zoneHeight(zone, checkpoint.x);
      if (checkpoint.isSectorBoundary) {
        const weather = getWeather(checkpoint.weatherId ?? game.weather);
        this.drawSectorArch(
          ctx,
          checkpoint.x,
          y,
          checkpoint.id,
          checkpoint.biomeName ?? checkpoint.label,
          weather.icon,
          weather.name,
        );
        continue;
      }
      ctx.strokeStyle = checkpoint.id <= game.lastCheckpoint.id ? "rgba(240,222,174,.85)" : "rgba(240,222,174,.4)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(checkpoint.x, y - 4);
      ctx.lineTo(checkpoint.x, y - 92);
      ctx.stroke();
      ctx.fillStyle = checkpoint.id <= game.lastCheckpoint.id ? "#e5d19c" : "#b9b69a";
      ctx.beginPath();
      ctx.moveTo(checkpoint.x + 1, y - 91);
      ctx.lineTo(checkpoint.x + 43, y - 80);
      ctx.lineTo(checkpoint.x + 1, y - 68);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "rgba(26,38,32,.54)";
      ctx.font = "700 9px 'DM Mono', monospace";
      ctx.fillText(String(checkpoint.id).padStart(2, "0"), checkpoint.x + 9, y - 78);
    }
  }

  private drawSectorArch(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    sector: number,
    biome: string,
    weatherIcon: string,
    weatherName: string,
  ): void {
    ctx.save();
    ctx.strokeStyle = "rgba(30,43,35,.82)";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(x - 134, y);
    ctx.lineTo(x - 134, y - 130);
    ctx.lineTo(x + 134, y - 130);
    ctx.lineTo(x + 134, y);
    ctx.stroke();
    ctx.fillStyle = "#d77b56";
    ctx.fillRect(x - 132, y - 150, 264, 42);
    ctx.fillStyle = "#fff0d3";
    ctx.textAlign = "center";
    ctx.font = "700 10px 'DM Mono', monospace";
    ctx.fillText(`${sector.toFixed(1)} KM · ${biome}`, x, y - 131, 250);
    ctx.font = "600 9px 'DM Mono', monospace";
    ctx.fillText(`${weatherIcon} ${weatherName.toUpperCase()} · TIME BONUS`, x, y - 115, 250);
    ctx.textAlign = "start";
    ctx.restore();
  }

  private drawCollectibles(game: GameSnapshot): void {
    const ctx = this.context;
    for (const token of game.collectibles) {
      if (token.collected || token.x < game.cameraX - 50 || token.x > game.cameraX + game.width + 50) continue;
      const bob = Math.sin(performance.now() * 0.003 + token.x) * 4;
      ctx.save();
      ctx.translate(token.x, token.y + bob);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = "rgba(243,216,137,.20)";
      ctx.fillRect(-18, -18, 36, 36);
      ctx.fillStyle = "#f4d788";
      ctx.fillRect(-9, -9, 18, 18);
      ctx.strokeStyle = "#fff3c7";
      ctx.lineWidth = 2;
      ctx.strokeRect(-5, -5, 10, 10);
      ctx.restore();
    }
  }

  private drawObstacles(game: GameSnapshot): void {
    const ctx = this.context;
    for (const obstacle of game.obstacles) {
      if (obstacle.cleared || obstacle.x < game.cameraX - 100 || obstacle.x > game.cameraX + game.width + 100) continue;
      const zone = game.zones.find((item) => obstacle.x >= item.start && obstacle.x <= item.end);
      if (!zone) continue;
      const ground = this.zoneHeight(zone, obstacle.x);
      if (obstacle.type === "barrier") {
        ctx.save();
        ctx.translate(obstacle.x, ground);
        ctx.fillStyle = "rgba(38,35,27,.24)";
        ctx.beginPath();
        ctx.ellipse(0, 1, 23, 5, 0, 0, TWO_PI);
        ctx.fill();
        ctx.fillStyle = "#8b573b";
        ctx.fillRect(-8, -obstacle.height, 16, obstacle.height);
        ctx.fillStyle = "#b77a4b";
        ctx.fillRect(-21, -obstacle.height - 8, 42, 10);
        ctx.fillStyle = "#d49a5e";
        ctx.fillRect(-18, -obstacle.height - 8, 36, 3);
        ctx.fillStyle = "rgba(247,220,166,.48)";
        ctx.fillRect(-16, -obstacle.height + 7, 3, 8);
        ctx.fillRect(13, -obstacle.height + 7, 3, 8);
        ctx.restore();
      } else {
        ctx.save();
        ctx.translate(obstacle.x, ground - obstacle.height * 0.42);
        ctx.fillStyle = "#686d63";
        ctx.beginPath();
        ctx.moveTo(-20, 10);
        ctx.lineTo(-14, -obstacle.height * 0.42);
        ctx.lineTo(2, -obstacle.height);
        ctx.lineTo(18, -obstacle.height * 0.55);
        ctx.lineTo(22, 10);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "rgba(226,223,195,.42)";
        ctx.beginPath();
        ctx.moveTo(-8, -obstacle.height * 0.45);
        ctx.lineTo(2, -obstacle.height + 6);
        ctx.lineTo(10, -obstacle.height * 0.52);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
  }

  private drawBeerHazards(game: GameSnapshot): void {
        const ctx = this.context;
        for (const hazard of game.beerHazards) {
          if (
            hazard.phase === "done" ||
            hazard.x < game.cameraX - 140 ||
            hazard.x > game.cameraX + game.width + 140
          ) {
            continue;
          }

          const fanZone = game.zones.find((zone) => hazard.x >= zone.start && hazard.x <= zone.end);
          if (!fanZone) continue;
          const fanGround = this.zoneHeight(fanZone, hazard.x);
          const fanX = hazard.x - 24;
          const raisingCup = hazard.phase === "warning" || hazard.phase === "thrown";

          ctx.save();
          ctx.translate(fanX, fanGround);
          ctx.fillStyle = "#304239";
          ctx.fillRect(-8, -32, 16, 25);
          ctx.fillStyle = "#d77848";
          ctx.fillRect(-10, -31, 20, 12);
          ctx.strokeStyle = "#d4a47b";
          ctx.lineWidth = 5;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(-5, -25);
          ctx.lineTo(-14, -11);
          ctx.moveTo(5, -25);
          ctx.lineTo(raisingCup ? 11 : 15, raisingCup ? -48 : -12);
          ctx.stroke();
          ctx.fillStyle = "#d49a72";
          ctx.beginPath();
          ctx.arc(0, -40, 8, 0, TWO_PI);
          ctx.fill();
          ctx.fillStyle = "#34463e";
          ctx.beginPath();
          ctx.arc(0, -43, 9, Math.PI, TWO_PI);
          ctx.fill();
          ctx.fillStyle = "#f4dcaa";
          ctx.fillRect(-9, -50, 16, 3);
          if (raisingCup) {
            ctx.fillStyle = "#f0ca63";
            ctx.fillRect(7, -56, 8, 7);
            ctx.fillStyle = "#fff4d8";
            ctx.fillRect(8, -54, 6, 2);
          }
          ctx.strokeStyle = "#f6e8c1";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-13, -10);
          ctx.lineTo(-16, 0);
          ctx.moveTo(5, -10);
          ctx.lineTo(8, 0);
          ctx.stroke();
          ctx.strokeStyle = "rgba(244,231,195,.8)";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(-44, -15);
          ctx.lineTo(24, -15);
          ctx.stroke();
          ctx.fillStyle = "#f2e7cb";
          ctx.fillRect(-44, -18, 68, 3);
          ctx.restore();

          if (hazard.phase === "warning") {
            const pulse = 1 + Math.sin(performance.now() * 0.018) * 0.06;
            ctx.save();
            ctx.translate(fanX + 16, fanGround - 80);
            ctx.scale(pulse, pulse);
            ctx.fillStyle = "rgba(255,244,215,.94)";
            ctx.beginPath();
            ctx.arc(0, 0, 13, 0, TWO_PI);
            ctx.fill();
            ctx.fillStyle = "#a84932";
            ctx.font = "900 17px 'DM Mono', monospace";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText("!", 0, 1);
            ctx.restore();
          }

          if (hazard.phase === "thrown") {
            ctx.save();
            ctx.strokeStyle = "rgba(255,221,129,.45)";
            ctx.lineWidth = 2;
            ctx.setLineDash([5, 6]);
            ctx.beginPath();
            ctx.moveTo(hazard.cupStartX, hazard.cupStartY);
            ctx.quadraticCurveTo(
              (hazard.cupStartX + hazard.landingX) / 2,
              Math.min(hazard.cupStartY, hazard.landingY) - 105,
              hazard.landingX,
              hazard.landingY,
            );
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.translate(hazard.cupX, hazard.cupY);
            ctx.rotate(hazard.throwElapsed * 9);
            ctx.fillStyle = "#f2c65d";
            ctx.fillRect(-5, -5, 10, 10);
            ctx.fillStyle = "#fff2cc";
            ctx.fillRect(-4, -6, 7, 3);
            ctx.strokeStyle = "#fff0ce";
            ctx.lineWidth = 1.5;
            ctx.strokeRect(-5, -5, 10, 10);
            ctx.restore();
          }

          if (hazard.phase === "puddle" && hazard.puddleRemaining > 0) {
            const puddleZone = game.zones.find(
              (zone) => hazard.landingX >= zone.start && hazard.landingX <= zone.end,
            );
            if (!puddleZone) continue;
            const puddleGround = this.zoneHeight(puddleZone, hazard.landingX);
            ctx.save();
            ctx.translate(hazard.landingX, puddleGround - 2);
            ctx.fillStyle = "rgba(202,151,47,.34)";
            ctx.beginPath();
            ctx.ellipse(0, 0, 94, 10, 0, 0, TWO_PI);
            ctx.fill();
            ctx.fillStyle = "rgba(235,190,75,.78)";
            ctx.beginPath();
            ctx.ellipse(0, -2, 88, 6, 0, 0, TWO_PI);
            ctx.fill();
            ctx.fillStyle = "rgba(255,245,206,.92)";
            for (const [index, offset] of [-53, -28, 4, 36, 61].entries()) {
              const bubbleY = -5 - Math.sin(performance.now() * 0.006 + index) * 2;
              ctx.beginPath();
              ctx.arc(offset, bubbleY, index % 2 === 0 ? 2.5 : 1.7, 0, TWO_PI);
              ctx.fill();
            }
            ctx.restore();
  }
      }
    }

  private drawStartAndFinish(game: GameSnapshot): void {
    const ctx = this.context;
    if (game.cameraX < 300) {
      const startZone = game.zones.find((zone) => 170 >= zone.start && 170 <= zone.end);
      if (startZone) this.drawGate(ctx, 170, this.zoneHeight(startZone, 170), "START", "#e7d89e");
    }
    if (game.endlessMode) return;
    const finishZone = game.zones[game.zones.length - 1]!;
    const finishY = this.zoneHeight(finishZone, game.finishX);
    this.drawGate(ctx, game.finishX, finishY, "FINISH", "#fff1cf");
    ctx.fillStyle = "rgba(244,235,206,.88)";
    const tile = 15;
    for (let row = 0; row < 4; row += 1) {
      for (let col = 0; col < 2; col += 1) {
        if ((row + col) % 2 === 0) ctx.fillRect(game.finishX - 3 + col * tile, finishY - row * tile, tile, tile);
      }
    }
  }

  private drawGate(ctx: CanvasRenderingContext2D, x: number, y: number, label: string, color: string): void {
    ctx.strokeStyle = "rgba(40,52,43,.62)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - 118);
    ctx.lineTo(x + 52, y - 118);
    ctx.lineTo(x + 52, y);
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.fillRect(x + 3, y - 119, 46, 22);
    ctx.fillStyle = "#293b31";
    ctx.font = "800 8px 'DM Mono', monospace";
    ctx.textAlign = "center";
    ctx.fillText(label, x + 26, y - 105);
    ctx.textAlign = "start";
  }

  private drawBike(game: GameSnapshot): void {
    if (game.mode === "running" && game.bike.runner) {
      const runner = game.bike.runner;
      const phase = performance.now() * 0.014 + runner.position.x * 0.03;
      const strideAmount = Math.min(1, Math.abs(runner.velocity.x) / 4);
      const bounce = Math.abs(Math.sin(phase)) * 2.5 * strideAmount;
      this.drawRunner(runner, phase, strideAmount, bounce);
      this.drawCarriedBike(
        runner.position.x,
        runner.position.y,
        runner.velocity.x,
        game.vaulting,
        bounce,
        game.bike.frontWheel.angle,
        game.bike.rearWheel.angle,
      );
      this.drawRunnerCarryPose(runner, bounce);
      return;
    }

    const { chassis, frontWheel, rearWheel } = game.bike;
    this.drawWheel(rearWheel);
    this.drawWheel(frontWheel);
    const rear = rearWheel.position;
    const front = frontWheel.position;
    const crank = { x: (rear.x + front.x) * 0.5, y: (rear.y + front.y) * 0.5 };
    const head = { x: chassis.position.x + Math.cos(chassis.angle) * 26, y: chassis.position.y + Math.sin(chassis.angle) * 26 };
    const seat = { x: chassis.position.x - Math.cos(chassis.angle) * 20, y: chassis.position.y - Math.sin(chassis.angle) * 20 };

    this.drawBikeFrame(rear, front, crank, seat, head, rearWheel.angle);
    this.drawRider(chassis, seat, head, crank, game.hopCharge, rearWheel.angle, game.bike.sprinting, game.bike.lean);
  }

  private drawBikeFrame(
    rear: { x: number; y: number },
    front: { x: number; y: number },
    crank: { x: number; y: number },
    seat: { x: number; y: number },
    head: { x: number; y: number },
    crankAngle: number,
    ctx: CanvasRenderingContext2D = this.context,
    bikeCustomization: BikeCustomization = this.customization.bike,
  ): void {
    const pedalOffset = 9;
    const pedalA = {
      x: crank.x + Math.cos(crankAngle) * pedalOffset,
      y: crank.y + Math.sin(crankAngle) * pedalOffset,
    };
    const pedalB = {
      x: crank.x + Math.cos(crankAngle + Math.PI) * pedalOffset,
      y: crank.y + Math.sin(crankAngle + Math.PI) * pedalOffset,
    };

    const frameAppearance = getBikeFrameAppearance(bikeCustomization);
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = frameAppearance.baseColor;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(rear.x, rear.y);
    ctx.lineTo(seat.x, seat.y);
    ctx.lineTo(crank.x, crank.y);
    ctx.lineTo(rear.x, rear.y);
    ctx.moveTo(seat.x, seat.y);
    ctx.lineTo(head.x, head.y);
    ctx.lineTo(crank.x, crank.y);
    ctx.moveTo(head.x, head.y);
    ctx.lineTo(front.x, front.y);
    ctx.stroke();
    const frameTubes: FrameTube[] = [
      { start: rear, end: seat },
      { start: seat, end: crank },
      { start: crank, end: rear },
      { start: seat, end: head },
      { start: head, end: crank },
      { start: head, end: front },
    ];
    if (frameAppearance.forkColor) {
      ctx.strokeStyle = frameAppearance.forkColor;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(head.x, head.y);
      ctx.lineTo(front.x, front.y);
      ctx.stroke();
    }
    drawFrameAccentBands(ctx, frameTubes, frameAppearance.accentColors);
    ctx.strokeStyle = "#263832";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pedalA.x, pedalA.y);
    ctx.lineTo(pedalB.x, pedalB.y);
    ctx.stroke();
    ctx.fillStyle = "#263832";
    ctx.fillRect(pedalA.x - 4, pedalA.y - 2, 8, 4);
    ctx.fillRect(pedalB.x - 4, pedalB.y - 2, 8, 4);
    ctx.strokeStyle = getColorOption(BAR_TAPE_COLORS, bikeCustomization.barTape).color;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(head.x - 3, head.y - 1);
    ctx.lineTo(head.x + 10, head.y - 3);
    ctx.moveTo(seat.x - 3, seat.y - 3);
    ctx.lineTo(seat.x + 5, seat.y - 3);
    ctx.stroke();
    ctx.fillStyle = "#e7d89e";
    ctx.beginPath();
    ctx.arc(crank.x, crank.y, 5, 0, TWO_PI);
    ctx.fill();
    ctx.restore();
  }

  private drawWheel(wheel: Body): void {
    this.drawWheelAt(wheel.position.x, wheel.position.y, wheel.angle);
  }

  private drawWheelAt(
    x: number,
    y: number,
    angle: number,
    bikeCustomization: BikeCustomization = this.customization.bike,
    ctx: CanvasRenderingContext2D = this.context,
    radius = 19,
  ): void {
    const scale = radius / 19;
    const wheelTires = getWheelTirePreset(bikeCustomization.wheels);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = wheelTires.tireColor;
    ctx.beginPath();
    ctx.arc(0, 0, radius + 3 * scale, 0, TWO_PI);
    ctx.fill();
    ctx.strokeStyle = wheelTires.rimColor;
    ctx.lineWidth = 2 * scale;
    ctx.beginPath();
    ctx.arc(0, 0, radius - 4 * scale, 0, TWO_PI);
    ctx.stroke();
    ctx.strokeStyle = "rgba(222,221,190,.64)";
    ctx.lineWidth = scale;
    for (let spoke = 0; spoke < 8; spoke += 1) {
      const angle = spoke * Math.PI / 4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle) * 4 * scale, Math.sin(angle) * 4 * scale);
      ctx.lineTo(Math.cos(angle) * (radius - 4 * scale), Math.sin(angle) * (radius - 4 * scale));
      ctx.stroke();
    }
    ctx.fillStyle = "#e4d59e";
    ctx.beginPath();
    ctx.arc(0, 0, 4 * scale, 0, TWO_PI);
    ctx.fill();
    ctx.restore();
  }

  private drawRider(
    chassis: Body,
    seat: { x: number; y: number },
    head: { x: number; y: number },
    crank: { x: number; y: number },
    hopCharge: number,
    crankAngle: number,
    sprinting: boolean,
    weightShift: number,
  ): void {
    const ctx = this.context;
    const jersey = getJerseyStyle(this.customization.rider.jersey);
    const shorts = getColorOption(PANTS_COLORS, this.customization.rider.pants).color;
    const helmetColor = getColorOption(HELMET_COLORS, this.customization.rider.helmet).color;
    const glasses = getColorOption(GLASSES_COLORS, this.customization.rider.glasses).color;
    const speedLean = Math.max(-1, Math.min(1, chassis.velocity.x / 9)) * 3;
    const bodyShift = Math.max(-1, Math.min(1, weightShift)) * 9;
    const hip = {
      x: seat.x - 2 + speedLean + bodyShift + (sprinting ? 5 : 0),
      y: seat.y - (sprinting ? 24 : 8),
    };
    const shoulder = {
      x: head.x - 7 + bodyShift * 0.65 + (sprinting ? 5 : 0),
      y: head.y - 30 - hopCharge * 3 - (sprinting ? 11 : 0),
    };
    const helmetPosition = { x: shoulder.x + 9, y: shoulder.y - 8 };
    const pedalOffset = 9;
    const pedalNear = {
      x: crank.x + Math.cos(crankAngle) * pedalOffset,
      y: crank.y + Math.sin(crankAngle) * pedalOffset,
    };
    const pedalFar = {
      x: crank.x + Math.cos(crankAngle + Math.PI) * pedalOffset,
      y: crank.y + Math.sin(crankAngle + Math.PI) * pedalOffset,
    };
    const kneeNear = {
      x: hip.x + (pedalNear.x - hip.x) * 0.5 + 6,
      y: hip.y + (pedalNear.y - hip.y) * 0.5 - 2,
    };
    const kneeFar = {
      x: hip.x + (pedalFar.x - hip.x) * 0.5 - 5,
      y: hip.y + (pedalFar.y - hip.y) * 0.5 - 2,
    };

    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    drawJerseySegment(ctx, shoulder, hip, jersey, 9);
    ctx.fillStyle = shorts;
    ctx.beginPath();
    ctx.moveTo(hip.x - 7, hip.y - 3);
    ctx.lineTo(hip.x + 8, hip.y - 3);
    ctx.lineTo(hip.x + 11, hip.y + 4);
    ctx.lineTo(hip.x + 2, hip.y + 7);
    ctx.lineTo(hip.x - 8, hip.y + 4);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = shorts;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(hip.x, hip.y);
    ctx.lineTo(kneeNear.x, kneeNear.y);
    ctx.lineTo(pedalNear.x, pedalNear.y);
    ctx.moveTo(hip.x - 3, hip.y + 2);
    ctx.lineTo(kneeFar.x, kneeFar.y);
    ctx.lineTo(pedalFar.x, pedalFar.y);
    ctx.moveTo(pedalNear.x - 5, pedalNear.y - 1);
    ctx.lineTo(pedalNear.x + 5, pedalNear.y + 1);
    ctx.moveTo(pedalFar.x - 5, pedalFar.y - 1);
    ctx.lineTo(pedalFar.x + 5, pedalFar.y + 1);
    ctx.stroke();

    ctx.strokeStyle = jersey.baseColor;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(shoulder.x, shoulder.y);
    ctx.lineTo(head.x + 9, head.y + 5);
    ctx.moveTo(shoulder.x, shoulder.y);
    ctx.lineTo(head.x + 19, head.y - 5);
    ctx.stroke();
    drawHelmetAndGlasses(ctx, helmetPosition.x, helmetPosition.y, helmetColor, glasses);
    ctx.restore();
  }

  private drawRunner(runner: Body, phase: number, strideAmount: number, bounce: number): void {
    const ctx = this.context;
    const jersey = getJerseyStyle(this.customization.rider.jersey);
    const shorts = getColorOption(PANTS_COLORS, this.customization.rider.pants).color;
    const y = -bounce;
    const stride = Math.sin(phase) * 10 * strideAmount;

    ctx.save();
    ctx.translate(runner.position.x, runner.position.y);
    ctx.scale(RUNNER_VISUAL_SCALE, RUNNER_VISUAL_SCALE);
    ctx.lineCap = "round";

    const groundY = 13;
    const hip = { x: 0, y: y - 30 };
    const rearKnee = { x: -7 + stride, y: groundY - 20 - Math.max(0, stride) * 0.3 };
    const frontKnee = { x: 7 - stride, y: groundY - 20 - Math.max(0, -stride) * 0.3 };

    ctx.strokeStyle = shorts;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(hip.x, hip.y);
    ctx.lineTo(rearKnee.x, rearKnee.y);
    ctx.lineTo(-10 + stride * 1.3, groundY - Math.max(0, stride) * 0.45);
    ctx.moveTo(hip.x, hip.y);
    ctx.lineTo(frontKnee.x, frontKnee.y);
    ctx.lineTo(10 - stride * 1.3, groundY - Math.max(0, -stride) * 0.45);
    ctx.stroke();

    ctx.strokeStyle = "#253731";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-10 + stride * 1.3, groundY - Math.max(0, stride) * 0.45);
    ctx.lineTo(-2 + stride * 1.3, groundY - 1 - Math.max(0, stride) * 0.45);
    ctx.moveTo(10 - stride * 1.3, groundY - Math.max(0, -stride) * 0.45);
    ctx.lineTo(19 - stride * 1.3, groundY - 1 - Math.max(0, -stride) * 0.45);
    ctx.stroke();

    drawRunningJersey(ctx, y, jersey);

    ctx.fillStyle = shorts;
    ctx.beginPath();
    ctx.moveTo(-9, y - 36);
    ctx.lineTo(9, y - 36);
    ctx.lineTo(10, y - 27);
    ctx.lineTo(3, y - 24);
    ctx.lineTo(-7, y - 25);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#e3d39e";
    ctx.beginPath();
    ctx.moveTo(-4, y - 49);
    ctx.lineTo(2, y - 48);
    ctx.lineTo(1, y - 20);
    ctx.lineTo(-4, y - 20);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  private drawRunnerCarryPose(runner: Body, bounce: number): void {
    const ctx = this.context;
    const jersey = getJerseyStyle(this.customization.rider.jersey);
    const helmetColor = getColorOption(HELMET_COLORS, this.customization.rider.helmet).color;
    const glasses = getColorOption(GLASSES_COLORS, this.customization.rider.glasses).color;
    const y = -bounce;
    const head = { x: 4, y: y - 78 };

    ctx.save();
    ctx.translate(runner.position.x, runner.position.y);
    ctx.scale(RUNNER_VISUAL_SCALE, RUNNER_VISUAL_SCALE);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    ctx.strokeStyle = jersey.baseColor;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(-5, y - 51);
    ctx.lineTo(-15, y - 44);
    ctx.stroke();
    ctx.moveTo(5, y - 51);
    ctx.lineTo(17, y - 44);
    ctx.stroke();

    ctx.strokeStyle = "#d49a72";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-15, y - 44);
    ctx.lineTo(-22, y - 51);
    ctx.moveTo(17, y - 44);
    ctx.lineTo(40, y - 54);
    ctx.stroke();

    ctx.fillStyle = "#263832";
    ctx.beginPath();
    ctx.arc(-22, y - 51, 3.5, 0, TWO_PI);
    ctx.arc(40, y - 54, 3.5, 0, TWO_PI);
    ctx.fill();

    ctx.strokeStyle = "#d49a72";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(2, y - 52);
    ctx.lineTo(head.x, head.y + 8);
    ctx.stroke();
    drawHelmetAndGlasses(ctx, head.x, head.y, helmetColor, glasses);
    ctx.restore();
  }

  private drawCarriedBike(
    x: number,
    y: number,
    speed: number,
    vaulting: boolean,
    bounce: number,
    frontWheelAngle: number,
    rearWheelAngle: number,
  ): void {
    const ctx = this.context;
    const pivotY = y - 46 - bounce;
    const angle = vaulting ? -0.08 : Math.max(-0.04, Math.min(0.04, speed * 0.004));
    ctx.save();
    ctx.translate(x, pivotY);
    ctx.rotate(angle);
    this.drawWheelAt(-34, 36, rearWheelAngle);
    this.drawWheelAt(34, 36, frontWheelAngle);

    const rear = { x: -34, y: 36 };
    const seat = { x: -20, y: 0 };
    const crank = { x: 0, y: 36 };
    const head = { x: 26, y: 0 };
    const front = { x: 34, y: 36 };
    this.drawBikeFrame(rear, front, crank, seat, head, rearWheelAngle);
    ctx.restore();
  }

  private drawSpeedEffects(game: GameSnapshot): void {
    if (Math.abs(game.bike.speed) < 6.5) return;
    const ctx = this.context;
    const intensity = Math.min(0.2, (Math.abs(game.bike.speed) - 6.5) * 0.035);
    ctx.strokeStyle = `rgba(255,255,235,${intensity})`;
    ctx.lineWidth = 2;
    for (let i = 0; i < 10; i += 1) {
      const y = (i * 97 + game.elapsed * 640) % Math.max(1, game.height);
      const x = (i * 157 + game.elapsed * 180) % Math.max(1, game.width);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 20 + game.bike.speed * 3, y - 5);
      ctx.stroke();
    }
  }

  private drawGrain(): void {
    const ctx = this.context;
    ctx.fillStyle = "rgba(35,43,35,.035)";
    const step = 37;
    for (let y = 0; y < this.height; y += step) {
      for (let x = 0; x < this.width; x += step) {
        if ((x * 3 + y * 7) % 5 === 0) ctx.fillRect(x, y, 1, 1);
      }
    }
  }

  private drawBeerSplash(game: GameSnapshot): void {
        if (game.beerSplashRemaining <= 0) return;
        const ctx = this.context;
        const alpha = 0.24 * Math.min(1, game.beerSplashRemaining / 0.4);
        const edgeSize = Math.min(125, this.width * 0.18, this.height * 0.22);
        const gradients = [
          [0, 0, 0, edgeSize],
          [0, this.height, 0, this.height - edgeSize],
          [0, 0, edgeSize, 0],
          [this.width, 0, this.width - edgeSize, 0],
        ];
        for (const [x0, y0, x1, y1] of gradients) {
          const gradient = ctx.createLinearGradient(x0!, y0!, x1!, y1!);
          gradient.addColorStop(0, `rgba(218,169,74,${alpha})`);
          gradient.addColorStop(1, "rgba(218,169,74,0)");
          ctx.fillStyle = gradient;
          ctx.fillRect(0, 0, this.width, this.height);
        }
        ctx.fillStyle = `rgba(255,245,216,${alpha * 0.9})`;
        for (const [index, point] of [
          [18, 22],
          [this.width - 26, 34],
          [22, this.height - 28],
          [this.width - 30, this.height - 22],
        ].entries()) {
          ctx.beginPath();
          ctx.arc(point[0]!, point[1]!, 3 + index % 2, 0, TWO_PI);
          ctx.fill();
        }
  }

  private sampleZone(
    zone: TerrainZone,
    left: number,
    right: number,
    profile: TerrainPoint[],
  ): Array<{ x: number; y: number }> {
    const from = Math.max(zone.start, left);
    const to = Math.min(zone.end, right);
    if (from >= to) return [];
    if (zone.visualPoints) {
      const visiblePoints = profile.filter((point) => point.x >= from && point.x <= to);
      if (visiblePoints[0]?.x !== from) {
        visiblePoints.unshift({ x: from, y: this.pointsHeight(profile, from) });
      }
      if (visiblePoints[visiblePoints.length - 1]?.x !== to) {
        visiblePoints.push({ x: to, y: this.pointsHeight(profile, to) });
      }
      return visiblePoints;
    }
    const step = 24;
    const points = [{ x: from, y: this.pointsHeight(profile, from) }];
    for (let x = Math.ceil(from / step) * step; x < to; x += step) {
      points.push({ x, y: this.pointsHeight(profile, x) });
    }
    points.push({ x: to, y: this.pointsHeight(profile, to) });
    return points;
  }

  private zoneHeight(zone: TerrainZone, x: number): number {
    return this.pointsHeight(zone.points, x);
  }

  private pointsHeight(points: TerrainPoint[], x: number): number {
    const index = points.findIndex((point, i) => points[i + 1] !== undefined && x >= point.x && x <= points[i + 1]!.x);
    const from = points[Math.max(0, index)]!;
    const to = points[Math.min(points.length - 1, Math.max(1, index + 1))]!;
    const t = to.x === from.x ? 0 : Math.max(0, Math.min(1, (x - from.x) / (to.x - from.x)));
    return from.y + (to.y - from.y) * t;
  }

  private shade(hex: string, amount: number): string {
    const value = Number.parseInt(hex.slice(1), 16);
    const red = Math.max(0, Math.min(255, (value >> 16) + amount));
    const green = Math.max(0, Math.min(255, ((value >> 8) & 0xff) + amount));
    const blue = Math.max(0, Math.min(255, (value & 0xff) + amount));
    return `rgb(${red}, ${green}, ${blue})`;
  }
}
