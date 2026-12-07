import { Body } from "matter-js";
import {
  BASIC_JERSEYS,
  BAR_TAPE_COLORS,
  DEFAULT_CUSTOMIZATION,
  FRAME_COLORS,
  GLASSES_COLORS,
  HELMET_COLORS,
  PANTS_COLORS,
  SPECIAL_JERSEYS,
  SPECIAL_FRAME_PAINTS,
  WHEEL_TIRE_PRESETS,
  loadCustomization,
  saveCustomization as saveCustomizationData,
  type BikeCustomization,
  type ColorOption,
  type Customization,
  type JerseyStyle,
  type RiderCustomization,
} from "../config/customizationConfig";
import { PHYSICS_CONFIG } from "../config/physicsConfig";
import { getWeather, isWeatherSelection } from "../config/weatherConfig";
import { Bike } from "../entities/Bike";
import { Rider } from "../entities/Rider";
import { COURSES, type CourseDefinition } from "../levels";
import { CourseBuilder } from "../world/CourseBuilder";
import { BIOME_LENGTH_METERS, EndlessGenerator } from "../world/EndlessGenerator";
import type { BeerTossHazard } from "../world/props/BeerTossHazard";
import { CrowdAudio } from "./CrowdAudio";
import { InputController } from "./input";
import { Renderer } from "./renderer";
import type { Checkpoint, GameSnapshot, RacePhase, RaceThemeId, WeatherId, WeatherSelection } from "./types";
import { gameSpeedToKmh } from "./units";

const BEST_TIME_KEY_PREFIX = "mudline:best-time:v3:";
const LEGACY_BEST_TIME_KEY_PREFIX = "mudline:best-time:v2:";
const LEGACY_BEST_TIME_KEY = "mudline:best-time:v1";
const ENDLESS_BEST_DISTANCE_KEY = "mudline:endless-best-km:v1";
const CROSS_COINS_KEY = "mudline:cross-coins:v1";
const PIXELS_PER_KILOMETER = 45_000;
const INITIAL_BROOM_TIME_SECONDS = 35;
const BROOM_PACE_TARGET_KMH = 30;
const BROOM_MIN_DRAIN_RATE = 0.06;
const BROOM_MAX_DRAIN_RATE = 0.45;
const BROOM_STALL_DRAIN_RATE = 1.4;
const BROOM_RUN_DRAIN_RATE = 0.08;
const FIXED_STEP_MS = 1000 / PHYSICS_CONFIG.world.simulationStepsPerSecond;
const BEER_TELEGRAPH_SECONDS = 0.6;
const BEER_FLIGHT_SECONDS = 0.62;
const BEER_PUDDLE_SECONDS = 1.5;
const BEER_PUDDLE_HALF_WIDTH = 90;
const MUD_SAND_DISMOUNT_THRESHOLD_KMH = PHYSICS_CONFIG.stamina.mudSandDismountThresholdKmh;
const THEME_LABELS: Record<RaceThemeId, string> = {
  MUD: "MUD",
  SAND: "SAND",
  SNOW: "SNOW",
  NIGHT_HARDPACK: "NIGHT",
  HARDPACK: "HARDPACK",
};

function required<T extends Element>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Missing required game interface element: ${selector}`);
  return element;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function formatTime(seconds: number, includeHours = false): string {
  const safe = Math.max(0, seconds);
  const minutes = Math.floor(safe / 60);
  const wholeSeconds = Math.floor(safe % 60);
  const hundredths = Math.floor((safe % 1) * 100);
  if (includeHours && minutes >= 60) {
    const hours = Math.floor(minutes / 60);
    return `${String(hours).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}:${String(wholeSeconds).padStart(2, "0")}`;
  }
  return `${String(minutes).padStart(2, "0")}:${String(wholeSeconds).padStart(2, "0")}.${String(hundredths).padStart(2, "0")}`;
}

export class Game {
  private readonly courses: readonly CourseDefinition[];
  private selectedCourse: CourseDefinition;
  private weatherSelection: WeatherSelection = "DYNAMIC";
  private activeTheme: RaceThemeId;
  private activeWeather: WeatherId;
  private activeEndlessBiomeIndex = 0;
  private course: CourseBuilder;
  private rider = new Rider();
  private physics: Bike;
  private readonly input = new InputController();
  private readonly renderer: Renderer;
  private readonly crowdAudio = new CrowdAudio();
  private readonly ui = {
    home: required<HTMLElement>("#home-overlay"),
    courseList: required<HTMLElement>("#course-list"),
    courseProgress: required<HTMLElement>("#course-progress"),
    endlessHud: required<HTMLElement>("#endless-hud"),
    endlessDistance: required<HTMLElement>("#endless-distance-value"),
    endlessBroom: required<HTMLElement>("#endless-broom-value"),
    endlessBestDistance: required<HTMLElement>("#endless-best-km"),
    coinBalance: required<HTMLElement>("#coin-balance"),
    endlessSummary: required<HTMLElement>("#endless-summary-overlay"),
    endlessSummaryDistance: required<HTMLElement>("#endless-summary-distance"),
    endlessSummarySectors: required<HTMLElement>("#endless-summary-sectors"),
    endlessSummaryCause: required<HTMLElement>("#endless-summary-cause"),
    endlessSummaryCoins: required<HTMLElement>("#endless-summary-coins"),
    endlessNewBest: required<HTMLElement>("#endless-new-best"),
    customizationOverlay: required<HTMLElement>("#customization-overlay"),
    customizationPreview: required<HTMLCanvasElement>("#customization-preview-canvas"),
    customizationStatus: required<HTMLElement>("#customization-status"),
    weatherSelect: required<HTMLSelectElement>("#weather-select"),
    courseLabel: required<HTMLElement>("#course-label"),
    weatherValue: required<HTMLElement>("#weather-value"),
    pause: required<HTMLElement>("#pause-overlay"),
    crash: required<HTMLElement>("#crash-overlay"),
    finish: required<HTMLElement>("#finish-overlay"),
    countdown: required<HTMLElement>("#countdown"),
    toast: required<HTMLElement>("#toast"),
    timer: required<HTMLElement>("#timer-value"),
    speed: required<HTMLElement>("#speed-value"),
    speedFill: required<HTMLElement>("#speed-meter-fill"),
    staminaCard: required<HTMLElement>("#stamina-card"),
    staminaValue: required<HTMLElement>("#stamina-value"),
    staminaFill: required<HTMLElement>("#stamina-meter-fill"),
    staminaStatus: required<HTMLElement>("#stamina-status"),
    state: required<HTMLElement>("#state-value"),
    surface: required<HTMLElement>("#surface-value"),
    traction: required<HTMLElement>("#traction-value"),
    score: required<HTMLElement>("#score-value"),
    combo: required<HTMLElement>("#combo-value"),
    progress: required<HTMLElement>("#progress-fill"),
    marker: required<HTMLElement>("#progress-marker"),
    checkpoint: required<HTMLElement>("#checkpoint-label"),
    penalty: required<HTMLElement>("#time-penalty"),
    split: required<HTMLElement>("#split-value"),
    status: required<HTMLElement>("#run-status"),
    finishTime: required<HTMLElement>("#finish-time"),
    finishScore: required<HTMLElement>("#finish-score"),
    finishBest: required<HTMLElement>("#finish-best"),
    finishMessage: required<HTMLElement>("#finish-message"),
    crashCopy: required<HTMLElement>("#crash-copy"),
    pauseButton: required<HTMLButtonElement>("#pause-button"),
  };

  private phase: RacePhase = "home";
  private elapsed = 0;
  private penalty = 0;
  private score = 0;
  private combo = 0;
  private comboDeadline = 0;
  private hopCharge = 0;
  private hopCharging = false;
  private vaultTimer = 0;
  private countdown = 0;
  private accumulator = 0;
  private cameraX = 0;
  private cameraY = 0;
  private width = 1280;
  private height = 720;
  private lastFrame = 0;
  private lastUiUpdate = 0;
  private toastTimer = 0;
  private toastSequence = 0;
  private lastCheckpoint: Checkpoint;
  private checkpointIndex = 0;
  private airStyle = 0;
  private showFinishFlash = false;
  private customization: Customization = loadCustomization();
  private customizationDraft: Customization = {
    rider: { ...DEFAULT_CUSTOMIZATION.rider },
    bike: { ...DEFAULT_CUSTOMIZATION.bike },
  };
  private customizationOpen = false;
  private customizationTab: "rider" | "bike" = "rider";
  private previewMode: "bike" | "running" = "bike";
  private endlessMode = false;
  private endlessGenerator: EndlessGenerator | null = null;
  private endlessStartX = 150;
  private broomTimeRemaining = INITIAL_BROOM_TIME_SECONDS;
  private endlessSectorsCleared = 0;
  private bestEndlessKm = 0;
  private totalCoins = 0;
  private beerSplashRemaining = 0;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    courses: readonly CourseDefinition[] = COURSES,
  ) {
    if (courses.length === 0) throw new Error("At least one course must be registered.");
    this.courses = courses;
    this.selectedCourse = courses[0]!;
    this.activeTheme = this.selectedCourse.theme;
    this.activeWeather = this.resolveWeather(this.selectedCourse);
    this.course = new CourseBuilder(this.selectedCourse.blueprint, this.activeWeather);
    this.physics = new Bike(this.course, this.rider);
    this.lastCheckpoint = this.course.checkpoints[0]!;
    this.renderer = new Renderer(canvas);
    this.renderer.setCustomization(this.customization);
    this.bindUi();
    this.renderCourseCards();
    this.loadEndlessProgress();
    this.updateEndlessMenuStats();
    this.renderCustomizationOptions();
    this.updateCourseLabel();
    this.resize();
    this.cameraY = this.physics.riderY - this.height * PHYSICS_CONFIG.camera.riderScreenYFraction;
    window.addEventListener("resize", this.resize);
    window.addEventListener("mudline:pause", this.pauseFromEvent);
    this.setOverlayVisibility();
    this.updateHud();
  }

  start(): void {
    requestAnimationFrame(this.frame);
  }

  private readonly frame = (timestamp: number): void => {
    if (this.lastFrame === 0) this.lastFrame = timestamp;
    const delta = Math.min(100, timestamp - this.lastFrame);
    this.lastFrame = timestamp;
    this.update(delta / 1000, delta);
    this.render();
    requestAnimationFrame(this.frame);
  };

  private update(deltaSeconds: number, deltaMs: number): void {
    this.beerSplashRemaining = Math.max(0, this.beerSplashRemaining - deltaSeconds);
    if (this.phase === "countdown") {
      this.countdown -= deltaSeconds;
      if (this.countdown <= 0) {
        this.phase = "racing";
        this.ui.countdown.textContent = "GO!";
        this.countdown = -0.8;
      } else {
        this.ui.countdown.textContent = String(Math.ceil(this.countdown));
      }
    } else if (this.countdown < 0) {
      this.countdown += deltaSeconds;
      if (this.countdown >= 0) {
        this.ui.countdown.textContent = "";
        this.countdown = 0;
      }
    }

    if (this.phase === "racing" || this.phase === "crashed") {
      this.elapsed += deltaSeconds;
      if (this.combo > 1 && this.elapsed > this.comboDeadline) this.combo = 0;
    }

    if (this.phase === "racing") {
      this.accumulator += deltaMs;
      while (this.accumulator >= FIXED_STEP_MS) {
        this.simulateStep();
        this.accumulator -= FIXED_STEP_MS;
        if (this.phase !== "racing") break;
      }
    } else {
      this.accumulator = 0;
    }

    if (this.phase === "crashed" && this.toastTimer > 0) this.toastTimer -= deltaSeconds;
    if (this.phase === "racing" && this.toastTimer > 0) this.toastTimer -= deltaSeconds;
    if (this.phase === "racing" || this.phase === "crashed") this.updateCamera();
    if (timestampDue(this.lastUiUpdate, performance.now(), 90)) {
      this.lastUiUpdate = performance.now();
      this.updateHud();
    }
  }

  private simulateStep(): void {
    if (this.endlessMode && this.endlessGenerator) {
      this.endlessGenerator.update(
        this.physics.riderX,
        this.cameraX,
        this.course,
        this.physics.engine,
      );
    }
    const input = this.input.read();
    const playerX = this.physics.riderX;
    const zone = this.course.zoneAt(playerX);
    let surface = this.course.surfaceAt(playerX);
    const slope = this.course.slopeAt(playerX);

    if (surface.id === "stairs" && this.physics.riderMode === "riding") {
      this.showToastOnce("stairs-dismount", "STAIRS AHEAD · DISMOUNT WITH E");
    }

    if (input.dismountPressed) {
      if (this.physics.riderMode === "riding") {
        this.physics.dismount();
        this.showToast("SHOULDER THE BIKE · MUD WON'T SLOW YOU");
      } else {
        const nearby = this.course.obstacleAt(this.physics.riderX, 46);
        if (!nearby) {
          this.physics.mount(this.course.heightAt(this.physics.riderX));
          this.showToast("BACK IN THE SADDLE");
        } else {
          this.showToast("CLEAR THE OBSTACLE BEFORE MOUNTING");
        }
      }
    }

    if (this.physics.riderMode === "running" && input.hopPressed && this.physics.isGrounded) {
      const obstacle = this.course.obstacleAt(this.physics.riderX, 86);
      this.physics.jumpRunning(Boolean(obstacle));
      this.vaultTimer = obstacle ? PHYSICS_CONFIG.rider.vaultDurationSeconds : 0;
      if (obstacle) this.showToast("CLEAN VAULT");
    } else if (this.physics.riderMode === "riding") {
      if (input.hopPressed && this.physics.isGrounded) {
        this.hopCharging = true;
        this.hopCharge = 0;
      }
      if (this.hopCharging && input.hopHeld && this.physics.isGrounded) {
        this.hopCharge = Math.min(
          1,
          this.hopCharge + FIXED_STEP_MS / PHYSICS_CONFIG.jump.chargeDurationMs,
        );
      }
      if (input.hopReleased && this.hopCharging) {
        this.physics.hop(this.hopCharge);
        this.hopCharging = false;
      }
    }

    this.updateBeerHazards();
    surface = this.applyBeerSlick(surface, playerX, this.physics.isGrounded);
    const physicsInput = this.rider.updateStamina(
      input,
      surface,
      slope,
    );
    this.physics.update(physicsInput, surface, slope);
    this.updateBeerCupHits();
    this.vaultTimer = Math.max(0, this.vaultTimer - FIXED_STEP_MS / 1000);
    this.updateObstacles();
    if (this.phase !== "racing") return;
    this.collectTokens();
    this.updateCheckpoint();
    this.updateEndlessActiveBiome();
    this.checkLanding();
    if (this.phase !== "racing") return;
    if (this.endlessMode) {
      const speedKmh = gameSpeedToKmh(Math.abs(this.physics.bikeState.speed));
      const surfaceId = this.course.surfaceAt(this.physics.riderX).id;
      const isBog = surfaceId === "mud" || surfaceId === "sand";
      const pace = clamp(speedKmh / BROOM_PACE_TARGET_KMH, 0, 1);
      const drainRate =
        this.physics.riderMode === "running"
          ? input.pedal || input.right
            ? BROOM_RUN_DRAIN_RATE
            : BROOM_STALL_DRAIN_RATE
          : speedKmh < 3 || (isBog && speedKmh < 12)
            ? BROOM_STALL_DRAIN_RATE
            : BROOM_MIN_DRAIN_RATE + (1 - pace) * (BROOM_MAX_DRAIN_RATE - BROOM_MIN_DRAIN_RATE);
      this.broomTimeRemaining = Math.max(0, this.broomTimeRemaining - FIXED_STEP_MS / 1000 * drainRate);
      if (this.broomTimeRemaining === 0) {
        this.endEndlessRun("CAUGHT BY THE BROOM WAGON");
        return;
      }

    }
    this.checkFinish();
    this.airStyle += !this.physics.isGrounded && this.physics.riderMode === "riding" ? Math.abs(input.lean) / 60 : 0;
    if (this.physics.isGrounded && this.physics.riderMode === "riding" && !this.hopCharging) this.hopCharge = 0;

    if (
      zone.surface === "mud" &&
      this.physics.riderMode === "running" &&
      Math.abs(this.physics.bikeState.speed) > PHYSICS_CONFIG.rider.mudFeedbackMinimumSpeed
    ) {
      this.showToastOnce("mud-run", "FOOTWORK: MUD IMMUNITY");
    }
  }

  private updateBeerHazards(): void {
    const playerX = this.physics.riderX;
    const flightStep = FIXED_STEP_MS / 1000;
    for (const hazard of this.course.beerHazards) {
      switch (hazard.phase) {
        case "waiting":
          if (playerX > hazard.x + 450) {
            hazard.phase = "done";
          } else if (playerX >= hazard.x - 450) {
            hazard.phase = "warning";
            hazard.warningRemaining = BEER_TELEGRAPH_SECONDS;
          }
          break;
        case "warning":
          hazard.warningRemaining = Math.max(0, hazard.warningRemaining - flightStep);
          if (hazard.warningRemaining === 0) {
            hazard.phase = "thrown";
            hazard.throwElapsed = 0;
            hazard.cupStartX = hazard.x + 35;
            hazard.cupStartY = this.course.heightAt(hazard.x) - 48;
            hazard.landingX = hazard.x + 230;
            hazard.landingY = this.course.heightAt(hazard.landingX) - 5;
            hazard.cupX = hazard.cupStartX;
            hazard.cupY = hazard.cupStartY;
          }
          break;
        case "thrown": {
          hazard.throwElapsed = Math.min(BEER_FLIGHT_SECONDS, hazard.throwElapsed + flightStep);
          const progress = hazard.throwElapsed / BEER_FLIGHT_SECONDS;
          hazard.cupX = hazard.cupStartX + (hazard.landingX - hazard.cupStartX) * progress;
          hazard.cupY =
            hazard.cupStartY +
            (hazard.landingY - hazard.cupStartY) * progress -
            Math.sin(Math.PI * progress) * 92;
          if (progress === 1) {
            hazard.phase = "puddle";
            hazard.puddleRemaining = BEER_PUDDLE_SECONDS;
          }
          break;
        }
        case "puddle":
          hazard.puddleRemaining = Math.max(0, hazard.puddleRemaining - flightStep);
          if (hazard.puddleRemaining === 0) hazard.phase = "done";
          break;
        case "done":
          break;
      }
    }
  }

  private applyBeerSlick(
    surface: ReturnType<CourseBuilder["surfaceAt"]>,
    playerX: number,
    grounded: boolean,
  ): ReturnType<CourseBuilder["surfaceAt"]> {
    if (this.physics.riderMode !== "riding" || !grounded) return surface;
    const inPuddle = this.course.beerHazards.some(
      (hazard) =>
        hazard.phase === "puddle" &&
        hazard.puddleRemaining > 0 &&
        Math.abs(playerX - hazard.landingX) <= BEER_PUDDLE_HALF_WIDTH,
    );
    if (!inPuddle) return surface;
    return {
      ...surface,
      label: "BEER-SLICK",
      grip: Math.min(surface.grip, 0.12),
      rollingRetentionPerSecond: Math.min(surface.rollingRetentionPerSecond, 0.72),
      wheelSpinMultiplier: Math.max(surface.wheelSpinMultiplier, 3.2),
    };
  }

  private updateBeerCupHits(): void {
    const riderX = this.physics.riderX;
    const riderY = this.physics.riderY;
    for (const hazard of this.course.beerHazards) {
      if (hazard.phase !== "thrown") continue;
      const inRiderBounds =
        Math.abs(hazard.cupX - riderX) <= 30 &&
        hazard.cupY >= riderY - 92 &&
        hazard.cupY <= riderY + 24;
      if (!inRiderBounds) continue;
      hazard.phase = "done";
      this.beerSplashRemaining = BEER_PUDDLE_SECONDS;
      this.crowdAudio.playBeerHitCheer();
      break;
    }
  }

  private updateObstacles(): void {
    const x = this.physics.riderX;
    for (const obstacle of this.course.obstacles) {
      if (obstacle.cleared) continue;
      if (x > obstacle.x + 48) {
        obstacle.cleared = true;
        continue;
      }
      if (Math.abs(x - obstacle.x) > 32) continue;
      if (this.physics.riderMode === "running") {
        if (this.vaultTimer > 0) continue;
        const runner = this.physics.bikeState.runner;
        if (runner && x < obstacle.x + 18) {
          Body.setVelocity(runner, {
            x: Math.min(PHYSICS_CONFIG.rider.blockedObstacleSpeed, runner.velocity.x),
            y: runner.velocity.y,
          });
          this.showToastOnce(`blocked-${obstacle.id}`, "HOP THE BARRIER · SPACE");
        }
        continue;
      }
      const ground = this.course.heightAt(obstacle.x);
      const top = ground - obstacle.height;
      const wheels = [this.physics.frontWheel, this.physics.rearWheel];
      const hit = wheels.some((wheel) => {
        const insideX = Math.abs(wheel.position.x - obstacle.x) < 21;
        const overlapsY = wheel.position.y + 19 > top + 5 && wheel.position.y - 19 < ground;
        return insideX && overlapsY;
      });
      if (hit) {
        this.crash(obstacle.type === "rock" ? "The descent caught your wheel." : "Front wheel clipped a plank.");
        return;
      }
    }
  }

  private collectTokens(): void {
    const x = this.physics.riderX;
    const y = this.physics.riderY;
    for (const token of this.course.collectibles) {
      if (token.collected || Math.abs(token.x - x) > 27 || Math.abs(token.y - y) > 112) continue;
      token.collected = true;
      this.score += 250;
      this.combo = Math.min(9, this.combo + 1);
      this.comboDeadline = this.elapsed + 4.5;
      this.showToast(`LINE TOKEN +250${this.combo > 1 ? ` · ${this.combo}× STREAK` : ""}`);
    }
  }

  private updateCheckpoint(): void {
    const x = this.physics.riderX;
    const next = this.endlessMode
      ? this.course.checkpoints.find((checkpoint) => checkpoint.x > this.lastCheckpoint.x + 0.001)
      : this.course.checkpoints[this.checkpointIndex + 1];
    if (!next || x < next.x) return;
    this.checkpointIndex += 1;
    this.lastCheckpoint = next;
    if (this.endlessMode && next.isSectorBoundary) {
      this.endlessSectorsCleared += 1;
      const bonus = clamp(
        18 - (this.endlessSectorsCleared - 1),
        14,
        18,
      );
      this.broomTimeRemaining += bonus;
      return;
    }
    this.showToast(`CHECKPOINT ${String(next.id).padStart(2, "0")} · ${next.label}`);
  }

  private checkLanding(): void {
    const landing = this.physics.takeLanding();
    if (!landing) return;
    const mismatch = Math.abs(this.normalizeAngle(landing.angle - landing.slope));
    if (mismatch > PHYSICS_CONFIG.jump.maximumLandingAngleMismatch) {
      this.crash("Match the bike to the slope before landing.");
      return;
    }
    const airtimePoints = Math.floor(Math.max(0, landing.airTime - 0.25) * 240);
    const stylePoints = Math.floor(this.airStyle * 160);
    this.airStyle = 0;
    delete this.ui.toast.dataset.once;
    if (airtimePoints + stylePoints >= 70) {
      this.score += airtimePoints + stylePoints;
      this.combo = Math.min(9, this.combo + 1);
      this.comboDeadline = this.elapsed + 4.5;
      this.showToast(`SMOOTH LANDING +${airtimePoints + stylePoints}${this.combo > 1 ? ` · ${this.combo}× COMBO` : ""}`);
    }
  }

  private checkFinish(): void {
    if (this.endlessMode) return;
    if (this.physics.riderX < this.course.finishX || this.phase !== "racing") return;
    this.phase = "finished";
    this.showFinishFlash = true;
    this.saveBestTime();
    this.updateFinishScreen();
    this.setOverlayVisibility();
    this.showToast("");
  }

  private crash(reason: string): void {
    if (this.phase !== "racing") return;
    if (this.endlessMode) {
      this.endEndlessRun("CRASHED OUT");
      return;
    }
    this.phase = "crashed";
    this.physics.addCrashImpulse();
    this.ui.crashCopy.textContent = `${reason} Recover at the last checkpoint. The clock keeps running.`;
    this.setOverlayVisibility();
  }

  private recover(): void {
    if (this.phase !== "crashed") return;
    this.penalty += 5;
    const x = Math.min(this.course.finishX - 220, this.lastCheckpoint.x + 115);
    this.physics.resetAt(x, this.course.heightAt(x));
    this.phase = "racing";
    this.hopCharge = 0;
    this.hopCharging = false;
    this.accumulator = 0;
    this.showToast("+5 SECOND PENALTY · FIND YOUR RHYTHM");
    this.setOverlayVisibility();
  }

  private updateCamera(): void {
    const config = PHYSICS_CONFIG.camera;
    const riderX = this.physics.riderX;
    const targetX = clamp(
      riderX - this.width * config.horizontalFollowFraction,
      0,
      this.course.finishX - this.width * config.horizontalFinishPaddingFraction,
    );
    const slope = this.course.slopeAt(riderX);
    const lookAhead = Math.sin(slope) * config.verticalLookAheadPixels;
    const targetY =
      this.physics.riderY -
      this.height * config.riderScreenYFraction +
      lookAhead;
    this.cameraX += (targetX - this.cameraX) * config.followSmoothing;
    this.cameraY += (targetY - this.cameraY) * config.followSmoothing;
  }

  private render(): void {
    const x = this.physics.riderX;
    const surface = this.course.surfaceAt(x);
    const zone = this.course.zoneAt(x);
    const snapshot: GameSnapshot = {
      width: this.width,
      height: this.height,
      cameraX: this.cameraX,
      cameraY: this.cameraY,
      phase: this.phase,
      mode: this.physics.riderMode,
      bike: this.physics.bikeState,
      elapsed: this.elapsed,
      penalty: this.penalty,
      progress: this.endlessMode ? 0 : clamp(x / this.course.finishX, 0, 1),
      score: this.score,
      combo: this.combo,
      surface,
      theme: this.endlessMode ? this.activeTheme : (zone.themeId ?? this.course.theme),
      weather: this.endlessMode ? this.activeWeather : (zone.weatherId ?? this.activeWeather),
      zones: this.course.zones,
      obstacles: this.course.obstacles,
      beerHazards: this.course.beerHazards,
      collectibles: this.course.collectibles,
      checkpoints: this.course.checkpoints,
      lastCheckpoint: this.lastCheckpoint,
      finishX: this.course.finishX,
      hopCharge: this.hopCharge,
      vaulting: this.vaultTimer > 0,
      speedPulse: Math.abs(this.physics.bikeState.speed),
      beerSplashRemaining: this.beerSplashRemaining,
      showFinishFlash: this.showFinishFlash,
      endlessMode: this.endlessMode,
    };
    this.renderer.render(snapshot);
  }

  private updateHud(): void {
    const x = this.physics.riderX;
    const surface = this.applyBeerSlick(
      this.course.surfaceAt(x),
      x,
      this.physics.isGrounded,
    );
    const zone = this.course.zoneAt(x);
    const speed = this.physics.bikeState.speed;
    const speedKmh = gameSpeedToKmh(Math.abs(speed));
    const kmh = Math.max(0, Math.round(speedKmh));
    const bogTerrain = surface.id === "mud" || surface.id === "sand";
    const bogged =
      this.physics.riderMode === "riding" &&
      bogTerrain &&
      speedKmh < MUD_SAND_DISMOUNT_THRESHOLD_KMH;
    const progress = this.endlessMode ? 0 : clamp(x / this.course.finishX, 0, 1);
    this.ui.timer.textContent = formatTime(this.elapsed + this.penalty);
    this.ui.courseProgress.hidden = this.endlessMode;
    this.ui.endlessHud.hidden =
      !this.endlessMode ||
      !["countdown", "racing", "paused"].includes(this.phase);
    if (this.endlessMode) {
      const biomeLabel = this.endlessGenerator
        ? this.endlessGenerator.getBiomeForIndex(this.activeEndlessBiomeIndex).name
        : (zone.biomeName ?? "CROSS TOUR");
      this.ui.endlessDistance.textContent = `${this.getEndlessDistanceKm().toFixed(2)} km`;
      this.ui.endlessBroom.textContent = `BROOM ${this.broomTimeRemaining.toFixed(1)}s`;
      this.ui.endlessHud.classList.toggle("endless-broom-low", this.broomTimeRemaining <= 8);
      this.ui.courseLabel.textContent = `ENDLESS · ${biomeLabel}`;
    }
    this.ui.speed.textContent = String(kmh).padStart(2, "0");
    this.ui.speedFill.style.width =
      `${clamp(kmh / PHYSICS_CONFIG.bike.maxDownhillSpeedKmh, 0, 1) * 100}%`;
    const staminaPercent = Math.round(this.rider.stamina);
    const staminaRate = Math.round(this.rider.staminaRate);
    this.ui.staminaValue.textContent = `${staminaPercent}%`;
    this.ui.staminaFill.style.width = `${staminaPercent}%`;
    this.ui.staminaCard.setAttribute("aria-valuenow", String(staminaPercent));
    const staminaText = this.rider.sprintLockedUntilRecovery
      ? `${staminaPercent}% stamina; sprint locked until ${PHYSICS_CONFIG.stamina.sprintRecoveryThreshold}%`
      : `${staminaPercent}% stamina`;
    this.ui.staminaCard.setAttribute(
      "aria-valuetext",
      `${staminaText}; ${staminaRate > 0 ? "recovering" : staminaRate < 0 ? "effort" : "steady"} ${Math.abs(staminaRate)} per second${bogged ? "; running is faster while bogged" : ""}`,
    );
    this.ui.staminaStatus.textContent = this.rider.sprintLockedUntilRecovery
      ? `RECOVER TO ${PHYSICS_CONFIG.stamina.sprintRecoveryThreshold}%`
      : staminaRate < 0
        ? `EFFORT ${staminaRate}/S`
        : staminaRate >= PHYSICS_CONFIG.stamina.coastingRecoveryPerSecond
          ? `RECOVER +${staminaRate}/S`
          : staminaRate > 0
            ? `CRUISE +${staminaRate}/S`
            : staminaPercent <= PHYSICS_CONFIG.stamina.sprintRecoveryThreshold
              ? "LOW"
              : "READY";
    this.ui.staminaCard.classList.toggle(
      "stamina-low",
      staminaPercent <= PHYSICS_CONFIG.stamina.sprintRecoveryThreshold && staminaPercent > 0,
    );
    this.ui.staminaCard.classList.toggle("stamina-empty", staminaPercent === 0);
    this.ui.staminaCard.classList.toggle("stamina-bogged", bogged);
    this.ui.state.textContent = this.physics.riderMode === "riding" ? "ON BIKE" : "CARRYING BIKE";
    this.ui.surface.textContent = surface.label;
    const weather = getWeather(this.endlessMode ? this.activeWeather : (zone.weatherId ?? this.activeWeather));
    this.ui.weatherValue.textContent = `${weather.icon} ${weather.name.toUpperCase()}`;
    this.ui.weatherValue.setAttribute(
      "aria-label",
      `Weather: ${weather.name}. ${weather.description}`,
    );
    this.ui.traction.textContent =
      ((surface.id === "ice" || surface.wheelSpinMultiplier > 0) &&
      (this.physics.bikeState.sprinting || surface.grip <= 0.2))
        ? "REAR WHEEL SPIN"
        : bogged
          ? "BOGGED · RUN FASTER"
          : this.physics.riderMode === "running" && (surface.id === "mud" || surface.id === "sand")
            ? "MUD IMMUNITY"
            : surface.id === "mud" || surface.id === "sand"
              ? `DRAG ${Math.round((1 - surface.rollingRetentionPerSecond) * 1000) / 10}%`
              : `GRIP ${Math.round(surface.grip * 100)}%`;
    this.ui.score.textContent = String(this.score).padStart(5, "0");
    this.ui.combo.textContent = this.combo > 1 ? `${this.combo}× LINE STREAK` : "";
    this.ui.progress.style.width = `${progress * 100}%`;
    this.ui.marker.style.left = `${progress * 100}%`;
    this.ui.checkpoint.textContent = this.endlessMode
      ? `SECTOR ${String(this.endlessSectorsCleared + 1).padStart(2, "0")}`
      : this.lastCheckpoint.id === 1
        ? "START SECTION"
        : `CHECKPOINT ${String(this.lastCheckpoint.id).padStart(2, "0")}`;
    this.ui.penalty.textContent = this.penalty > 0 ? `+${this.penalty}.0` : "";
    const best = this.getBestTime();
    this.ui.split.textContent = `BEST ${best === null ? "—:—" : formatTime(best, false)}`;
    this.ui.pauseButton.disabled =
      this.phase === "home" ||
      this.phase === "finished" ||
      this.phase === "endless_summary";
    this.ui.status.textContent = this.phase === "home"
      ? "READY AT THE LINE"
      : this.endlessMode
        ? `${zone.biomeName ?? zone.label} · ${this.getEndlessDistanceKm().toFixed(2)} KM`
        : `${zone.label} · ${Math.round(progress * 100)}%`;
  }

  private updateFinishScreen(): void {
    const best = this.getBestTime();
    this.ui.finishTime.textContent = formatTime(this.elapsed + this.penalty);
    this.ui.finishScore.textContent = String(this.score).padStart(5, "0");
    this.ui.finishBest.textContent = best === null ? "—:—.—" : formatTime(best);
    this.ui.finishMessage.textContent =
      best !== null && this.elapsed + this.penalty <= best
        ? "Personal best. That line was yours."
        : "A clean run. There's always a faster line.";
  }

  private loadEndlessProgress(): void {
    this.bestEndlessKm = this.readNonNegativeStoredNumber(ENDLESS_BEST_DISTANCE_KEY);
    this.totalCoins = this.readNonNegativeStoredNumber(CROSS_COINS_KEY);
  }

  private readNonNegativeStoredNumber(key: string): number {
    try {
      const stored = window.localStorage.getItem(key);
      if (stored === null) return 0;
      const value = Number(stored);
      if (Number.isFinite(value) && value >= 0) return value;
      console.warn(`Stored value for "${key}" is invalid; using zero.`);
    } catch (error) {
      console.error(`Could not read "${key}" from local storage.`, error);
    }
    return 0;
  }

  private updateEndlessMenuStats(): void {
    this.ui.endlessBestDistance.textContent = `${this.bestEndlessKm.toFixed(2)} km`;
    this.ui.coinBalance.textContent = String(this.totalCoins);
  }

  private getEndlessDistanceKm(): number {
    return Math.max(0, (this.physics.riderX - this.endlessStartX) / PIXELS_PER_KILOMETER);
  }

  private endEndlessRun(cause: "CRASHED OUT" | "CAUGHT BY THE BROOM WAGON"): void {
    if (!this.endlessMode || this.phase !== "racing") return;
    const distanceKm = this.getEndlessDistanceKm();
    const newBest = distanceKm > this.bestEndlessKm;
    if (newBest) this.bestEndlessKm = distanceKm;

    const coinsEarned = Math.floor(distanceKm * 10) * 10 + this.endlessSectorsCleared * 25;
    this.totalCoins += coinsEarned;
    try {
      window.localStorage.setItem(ENDLESS_BEST_DISTANCE_KEY, String(this.bestEndlessKm));
      window.localStorage.setItem(CROSS_COINS_KEY, String(this.totalCoins));
    } catch (error) {
      console.error("Could not save Endless Cross Tour results to local storage.", error);
    }

    this.ui.endlessSummaryDistance.textContent = `${distanceKm.toFixed(2)} km`;
    this.ui.endlessSummarySectors.textContent = String(this.endlessSectorsCleared);
    this.ui.endlessSummaryCause.textContent = cause;
    this.ui.endlessSummaryCoins.textContent = String(coinsEarned);
    this.ui.endlessNewBest.hidden = !newBest;
    this.phase = "endless_summary";
    this.updateEndlessMenuStats();
    this.setOverlayVisibility();
    this.showToast("");
    this.updateHud();
  }

  private bindUi(): void {
    required<HTMLButtonElement>("#resume-button").addEventListener("click", () => this.resume());
    required<HTMLButtonElement>("#restart-button").addEventListener("click", () => this.restartCurrentRun());
    required<HTMLButtonElement>("#crash-restart-button").addEventListener("click", () => this.beginRace());
    required<HTMLButtonElement>("#recover-button").addEventListener("click", () => this.recover());
    required<HTMLButtonElement>("#again-button").addEventListener("click", () => this.beginRace());
    required<HTMLButtonElement>("#customize-rider-button").addEventListener("click", () => this.openCustomization());
    required<HTMLButtonElement>("#customization-close").addEventListener("click", () => this.closeCustomization());
    required<HTMLButtonElement>("#randomize-customization").addEventListener("click", () => this.randomizeCustomization());
    required<HTMLButtonElement>("#save-customization").addEventListener("click", () => this.saveCustomization());
    document.querySelectorAll<HTMLButtonElement>("[data-customization-tab]").forEach((button) => {
      button.addEventListener("click", () => {
        const tab = button.dataset.customizationTab;
        if (tab !== "rider" && tab !== "bike") {
          throw new Error(`Unknown customization tab: ${tab}`);
        }
        this.customizationTab = tab;
        this.updateCustomizationTab();
      });
    });
    document.querySelectorAll<HTMLButtonElement>("[data-preview-mode]").forEach((button) => {
      button.addEventListener("click", () => {
        const mode = button.dataset.previewMode;
        if (mode !== "bike" && mode !== "running") {
          throw new Error(`Unknown rider preview mode: ${mode}`);
        }
        this.previewMode = mode;
        document.querySelectorAll<HTMLButtonElement>("[data-preview-mode]").forEach((option) => {
          option.setAttribute("aria-pressed", String(option === button));
        });
        this.renderCustomizationPreview();
      });
    });
    this.ui.weatherSelect.addEventListener("change", () => this.changeWeatherSelection());
    required<HTMLButtonElement>("#change-course-pause").addEventListener("click", () => this.changeCourse());
    required<HTMLButtonElement>("#change-course-finish").addEventListener("click", () => this.changeCourse());
    this.ui.pauseButton.addEventListener("click", () => this.pause());
    window.addEventListener("keydown", (event) => {
      if (event.code === "KeyR" && this.phase === "crashed") this.recover();
      if (event.code === "KeyR" && (this.phase === "racing" || this.phase === "paused")) this.restartCurrentRun();
    });
    required<HTMLButtonElement>("#start-endless-button").addEventListener("click", () => this.startEndless());
    required<HTMLButtonElement>("#endless-play-again").addEventListener("click", () => this.startEndless());
    required<HTMLButtonElement>("#endless-back-menu").addEventListener("click", () => this.returnToMenu());
  }

  private openCustomization(): void {
    if (this.phase !== "home") return;
    this.customizationDraft = {
      rider: { ...this.customization.rider },
      bike: { ...this.customization.bike },
    };
    this.customizationTab = "rider";
    this.ui.customizationStatus.textContent = "";
    this.customizationOpen = true;
    this.updateCustomizationTab();
    this.renderCustomizationOptions();
    this.setOverlayVisibility();
    required<HTMLButtonElement>("#save-customization").focus();
  }

  private closeCustomization(): void {
    this.customizationOpen = false;
    this.ui.customizationStatus.textContent = "";
    this.setOverlayVisibility();
    required<HTMLButtonElement>("#customize-rider-button").focus();
  }

  private saveCustomization(): void {
    try {
      saveCustomizationData(this.customizationDraft);
    } catch (error) {
      console.error("Could not save customization to local storage.", error);
      this.ui.customizationStatus.textContent = "Could not save this kit in your browser. Try again.";
      return;
    }
    this.customization = {
      rider: { ...this.customizationDraft.rider },
      bike: { ...this.customizationDraft.bike },
    };
    this.renderer.setCustomization(this.customization);
    this.closeCustomization();
  }

  private randomizeCustomization(): void {
    if (this.customizationTab === "rider") {
      this.customizationDraft.rider = {
        jersey: this.randomId([...BASIC_JERSEYS, ...SPECIAL_JERSEYS]),
        pants: this.randomId(PANTS_COLORS),
        helmet: this.randomId(HELMET_COLORS),
        glasses: this.randomId(GLASSES_COLORS),
      };
    } else {
      this.customizationDraft.bike = {
        frameColor: this.randomId(FRAME_COLORS),
        specialPaint: this.randomId([{ id: "none" }, ...SPECIAL_FRAME_PAINTS]),
        wheels: this.randomId(WHEEL_TIRE_PRESETS),
        barTape: this.randomId(BAR_TAPE_COLORS),
      };
    }
    this.renderCustomizationOptions();
  }

  private randomId(options: readonly { id: string }[]): string {
    return options[Math.floor(Math.random() * options.length)]!.id;
  }

  private updateRiderCustomizationDraft(field: keyof RiderCustomization, value: string): void {
    this.customizationDraft.rider = { ...this.customizationDraft.rider, [field]: value };
    this.ui.customizationStatus.textContent = "";
    this.renderCustomizationOptions();
  }

  private updateBikeCustomizationDraft(field: keyof BikeCustomization, value: string): void {
    this.customizationDraft.bike = {
      ...this.customizationDraft.bike,
      [field]: value,
      ...(field === "frameColor" ? { specialPaint: "none" } : {}),
    };
    this.ui.customizationStatus.textContent = "";
    this.renderCustomizationOptions();
  }

  private updateCustomizationTab(): void {
    required<HTMLElement>("#rider-customization-panel").hidden = this.customizationTab !== "rider";
    required<HTMLElement>("#bike-customization-panel").hidden = this.customizationTab !== "bike";
    document.querySelectorAll<HTMLButtonElement>("[data-customization-tab]").forEach((button) => {
      const selected = button.dataset.customizationTab === this.customizationTab;
      button.setAttribute("aria-selected", String(selected));
      button.tabIndex = selected ? 0 : -1;
    });
    required<HTMLButtonElement>("#randomize-customization").textContent =
      `RANDOMIZE ${this.customizationTab.toUpperCase()} KIT`;
  }

  private renderCustomizationOptions(): void {
    this.renderJerseySwatches("#basic-jersey-options", BASIC_JERSEYS);
    this.renderJerseySwatches("#special-jersey-options", SPECIAL_JERSEYS);
    this.renderColorSwatches(
      "#pants-options",
      PANTS_COLORS,
      this.customizationDraft.rider.pants,
      (id) => this.updateRiderCustomizationDraft("pants", id),
    );
    this.renderColorSwatches(
      "#helmet-options",
      HELMET_COLORS,
      this.customizationDraft.rider.helmet,
      (id) => this.updateRiderCustomizationDraft("helmet", id),
    );
    this.renderColorSwatches(
      "#glasses-options",
      GLASSES_COLORS,
      this.customizationDraft.rider.glasses,
      (id) => this.updateRiderCustomizationDraft("glasses", id),
    );
    this.renderBikeOptions();
    this.renderCustomizationPreview();
  }

  private renderJerseySwatches(containerSelector: string, options: readonly JerseyStyle[]): void {
    const container = required<HTMLDivElement>(containerSelector);
    container.replaceChildren();
    for (const jersey of options) {
      const selected = this.customizationDraft.rider.jersey === jersey.id;
      const button = this.createSwatchButton(
        jersey.name,
        this.jerseySwatchBackground(jersey),
        selected,
      );
      button.addEventListener("click", () => this.updateRiderCustomizationDraft("jersey", jersey.id));
      container.append(button);
    }
  }

  private renderBikeOptions(): void {
    this.renderColorSwatches(
      "#frame-color-options",
      FRAME_COLORS,
      this.customizationDraft.bike.specialPaint === "none"
        ? this.customizationDraft.bike.frameColor
        : "",
      (id) => this.updateBikeCustomizationDraft("frameColor", id),
    );
    this.renderFramePaintSwatches();
    this.renderWheelTireSwatches();
    this.renderColorSwatches(
      "#bar-tape-options",
      BAR_TAPE_COLORS,
      this.customizationDraft.bike.barTape,
      (id) => this.updateBikeCustomizationDraft("barTape", id),
    );
  }

  private renderColorSwatches(
    containerSelector: string,
    options: readonly ColorOption[],
    selectedId: string,
    onSelect: (id: string) => void,
  ): void {
    const container = required<HTMLDivElement>(containerSelector);
    container.replaceChildren();
    for (const option of options) {
      const button = this.createSwatchButton(
        option.name,
        option.color,
        selectedId === option.id,
      );
      button.addEventListener("click", () => onSelect(option.id));
      container.append(button);
    }
  }

  private renderFramePaintSwatches(): void {
    const container = required<HTMLDivElement>("#special-frame-options");
    container.replaceChildren();
    for (const paint of SPECIAL_FRAME_PAINTS) {
      const basePaint = paint.forkColor
        ? `linear-gradient(135deg, ${paint.baseColor} 0 72%, ${paint.forkColor} 72% 100%)`
        : paint.baseColor;
      const accentStops = ["transparent 0%"];
      paint.accentColors.forEach((color, index) => {
        const start = 18 + index * 14;
        accentStops.push(
          `transparent ${start}%`,
          `${color} ${start}%`,
          `${color} ${start + 8}%`,
          `transparent ${start + 8}%`,
        );
      });
      accentStops.push("transparent 100%");
      const background = paint.accentColors.length > 0
        ? `linear-gradient(135deg, ${accentStops.join(", ")}), ${basePaint}`
        : basePaint;
      const button = this.createSwatchButton(
        paint.name,
        background,
        this.customizationDraft.bike.specialPaint === paint.id,
      );
      button.addEventListener("click", () => this.updateBikeCustomizationDraft("specialPaint", paint.id));
      container.append(button);
    }
  }

  private renderWheelTireSwatches(): void {
    const container = required<HTMLDivElement>("#wheel-tire-options");
    container.replaceChildren();
    for (const preset of WHEEL_TIRE_PRESETS) {
      const button = this.createSwatchButton(
        preset.name,
        `radial-gradient(circle, ${preset.rimColor} 0 42%, ${preset.tireColor} 44% 100%)`,
        this.customizationDraft.bike.wheels === preset.id,
      );
      button.addEventListener("click", () => this.updateBikeCustomizationDraft("wheels", preset.id));
      container.append(button);
    }
  }

  private createSwatchButton(name: string, background: string, selected: boolean): HTMLButtonElement {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `customization-swatch${selected ? " is-selected" : ""}`;
    button.setAttribute("aria-label", name);
    button.setAttribute("aria-pressed", String(selected));
    button.title = name;
    const color = document.createElement("span");
    color.className = "customization-swatch-color";
    color.style.background = background;
    const label = document.createElement("span");
    label.className = "customization-swatch-label";
    label.textContent = name;
    button.append(color, label);
    return button;
  }

  private jerseySwatchBackground(jersey: JerseyStyle): string {
    if (jersey.emblem) {
      return `linear-gradient(${jersey.emblem.color}, ${jersey.emblem.color}) center / 3px 13px no-repeat, linear-gradient(${jersey.emblem.color}, ${jersey.emblem.color}) center / 13px 3px no-repeat, ${jersey.baseColor}`;
    }
    const stops = [`${jersey.baseColor} 0%`];
    for (const stripe of jersey.stripes) {
      const top = `${stripe.top * 100}%`;
      const bottom = `${(stripe.top + stripe.height) * 100}%`;
      stops.push(`${jersey.baseColor} ${top}`, `${stripe.color} ${top}`, `${stripe.color} ${bottom}`, `${jersey.baseColor} ${bottom}`);
    }
    stops.push(`${jersey.baseColor} 100%`);
    return `linear-gradient(to bottom, ${stops.join(", ")})`;
  }

  private renderCustomizationPreview(): void {
    this.renderer.renderCustomizationPreview(
      this.ui.customizationPreview,
      this.customizationDraft,
      this.previewMode,
    );
  }

  private renderCourseCards(): void {
    this.ui.courseList.replaceChildren();
    for (const course of this.courses) {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "course-card";
      card.setAttribute(
        "aria-label",
        `Start ${course.name}, ${THEME_LABELS[course.theme]} theme, ${course.difficulty} difficulty`,
      );

      const heading = document.createElement("span");
      heading.className = "course-card-heading";
      const themeBadge = document.createElement("span");
      themeBadge.className = "course-theme-badge";
      themeBadge.textContent = THEME_LABELS[course.theme];
      const weather = getWeather(this.resolveWeather(course));
      const weatherBadge = document.createElement("span");
      weatherBadge.className = "course-weather-badge";
      weatherBadge.textContent = `${weather.icon} ${weather.name}`;
      const difficulty = document.createElement("span");
      difficulty.className = "course-difficulty";
      difficulty.textContent = course.difficulty;
      heading.append(themeBadge, weatherBadge, difficulty);

      const name = document.createElement("strong");
      name.className = "course-card-name";
      name.textContent = course.name;

      const description = document.createElement("span");
      description.className = "course-card-description";
      description.textContent = course.description;

      const meta = document.createElement("span");
      meta.className = "course-card-meta";
      const target = document.createElement("span");
      target.textContent = `TARGET ${formatTime(course.targetTime, false)}`;
      const record = document.createElement("span");
      record.className = "course-card-record";
      record.textContent = "BEST ";
      const recordTime = document.createElement("strong");
      const best = this.getBestTime(course.id, weather.id);
      recordTime.textContent = best === null ? "—:—.—" : formatTime(best);
      record.append(recordTime);
      meta.append(target, record);

      const start = document.createElement("span");
      start.className = "course-card-cta";
      start.textContent = "START COURSE ↗";
      card.append(heading, name, description, meta, start);
      card.addEventListener("click", () => this.selectCourse(course));
      this.ui.courseList.append(card);
    }
  }

  private selectCourse(course: CourseDefinition): void {
    this.endlessMode = false;
    this.endlessGenerator = null;
    this.selectedCourse = course;
    this.activeTheme = course.theme;
    this.activeWeather = this.resolveWeather(course);
    this.rider = new Rider();
    this.course = new CourseBuilder(course.blueprint, this.activeWeather);
    this.physics = new Bike(this.course, this.rider);
    this.lastCheckpoint = this.course.checkpoints[0]!;
    this.updateCourseLabel();
    this.beginRace();
  }

  private startEndless(): void {
    const generator = new EndlessGenerator();
    const start = generator.createStartingChunk();
    this.endlessMode = true;
    this.endlessGenerator = generator;
    this.activeEndlessBiomeIndex = 0;
    this.activeTheme = start.theme;
    this.activeWeather = start.weather;
    this.rider = new Rider();
    this.course = new CourseBuilder(
      {
        name: "Endless Cross Tour",
        theme: start.theme,
        biomeName: start.biomeName,
        sectorIndex: start.biomeIndex,
        startX: 0,
        startY: 540,
        segments: start.segments,
        checkpoints: [{ id: 0, distance: 0, label: "START" }],
      },
      start.weather,
    );
    this.physics = new Bike(this.course, this.rider);
    generator.update(150, 0, this.course, this.physics.engine);
    this.lastCheckpoint = this.course.checkpoints[0]!;
    this.endlessStartX = 150;
    this.broomTimeRemaining = INITIAL_BROOM_TIME_SECONDS;
    this.endlessSectorsCleared = 0;
    this.showFinishFlash = false;
    this.updateCourseLabel();
    this.beginRace();
  }

  private restartCurrentRun(): void {
    if (this.endlessMode) this.startEndless();
    else this.beginRace();
  }

  private returnToMenu(): void {
    this.endlessMode = false;
    this.endlessGenerator = null;
    this.activeTheme = this.selectedCourse.theme;
    this.activeWeather = this.resolveWeather(this.selectedCourse);
    this.rider = new Rider();
    this.course = new CourseBuilder(this.selectedCourse.blueprint, this.activeWeather);
    this.physics = new Bike(this.course, this.rider);
    this.lastCheckpoint = this.course.checkpoints[0]!;
    this.phase = "home";
    this.elapsed = 0;
    this.countdown = 0;
    this.ui.countdown.textContent = "";
    this.cameraX = 0;
    this.renderCourseCards();
    this.updateCourseLabel();
    this.setOverlayVisibility();
    this.updateHud();
  }

  private updateCourseLabel(): void {
    if (this.endlessMode) {
      const biomeLabel = this.endlessGenerator
        ? this.endlessGenerator.getBiomeForIndex(this.activeEndlessBiomeIndex).name
        : (this.course.zoneAt(this.physics.riderX).biomeName ?? "CROSS TOUR");
      this.ui.courseLabel.textContent = `ENDLESS · ${biomeLabel}`;
      return;
    }
    this.ui.courseLabel.textContent = `${THEME_LABELS[this.selectedCourse.theme]} · ${this.selectedCourse.name.toUpperCase()}`;
  }

  private updateEndlessActiveBiome(): void {
    if (!this.endlessMode || !this.endlessGenerator) return;
    const active = this.endlessGenerator.getActiveBiome(this.physics.riderX);
    if (active.biomeIndex <= this.activeEndlessBiomeIndex) return;

    this.activeEndlessBiomeIndex = active.biomeIndex;
    this.activeTheme = active.biome.theme;
    this.activeWeather = active.biome.weather;
    const weather = getWeather(active.biome.weather);
    const kmMark = ((active.biomeIndex * BIOME_LENGTH_METERS) / 1000).toFixed(1);
    const bonus = clamp(18 - (active.biomeIndex - 1), 14, 18);
    this.showToast(
      `${kmMark} KM — ${active.biome.name} (${weather.name.toUpperCase()}) · +${bonus}s`,
      3400,
    );
    this.updateCourseLabel();
    this.updateHud();
  }

  private resolveWeather(course: CourseDefinition): WeatherId {
    return this.weatherSelection === "DYNAMIC"
      ? course.recommendedWeather
      : this.weatherSelection;
  }

  private changeWeatherSelection(): void {
    const selection = this.ui.weatherSelect.value;
    if (!isWeatherSelection(selection)) {
      throw new Error(`Unknown weather selection: ${selection}`);
    }
    if (this.phase !== "home") {
      throw new Error("Weather can only be changed from the course selector.");
    }
    this.weatherSelection = selection;
    this.activeWeather = this.resolveWeather(this.selectedCourse);
    this.rider = new Rider();
    this.course = new CourseBuilder(this.selectedCourse.blueprint, this.activeWeather);
    this.physics = new Bike(this.course, this.rider);
    this.lastCheckpoint = this.course.checkpoints[0]!;
    this.renderCourseCards();
    this.updateHud();
  }

  private beginRace(): void {
    this.course.reset();
    this.physics.resetAt(150, this.course.heightAt(150));
    this.phase = "countdown";
    this.elapsed = 0;
    this.penalty = 0;
    this.score = 0;
    this.rider.resetStamina();
    this.combo = 0;
    this.comboDeadline = 0;
    this.hopCharge = 0;
    this.hopCharging = false;
    this.vaultTimer = 0;
    this.countdown = 3;
    this.accumulator = 0;
    this.cameraX = 0;
    const cameraConfig = PHYSICS_CONFIG.camera;
    this.cameraY =
      this.physics.riderY - this.height * cameraConfig.riderScreenYFraction;
    this.lastCheckpoint = this.course.checkpoints[0]!;
    this.checkpointIndex = 0;
    this.airStyle = 0;
    this.ui.countdown.textContent = "3";
    this.setOverlayVisibility();
    this.updateHud();
  }

  private changeCourse(): void {
    if (this.phase !== "paused" && this.phase !== "finished") return;
    if (this.endlessMode) {
      this.returnToMenu();
      return;
    }
    this.phase = "home";
    this.countdown = 0;
    this.ui.countdown.textContent = "";
    this.renderCourseCards();
    this.setOverlayVisibility();
    this.updateHud();
  }

  private pause(): void {
    if (this.phase !== "racing" && this.phase !== "countdown") return;
    this.phase = "paused";
    this.ui.countdown.textContent = "";
    this.setOverlayVisibility();
  }

  private readonly pauseFromEvent = (): void => {
    if (this.phase === "racing" || this.phase === "countdown") this.pause();
  };

  private resume(): void {
    if (this.phase !== "paused") return;
    this.phase = "racing";
    this.setOverlayVisibility();
  }

  private setOverlayVisibility(): void {
    this.ui.home.classList.toggle("hidden", this.phase !== "home");
    this.ui.customizationOverlay.classList.toggle("hidden", !this.customizationOpen);
    this.ui.customizationOverlay.setAttribute("aria-hidden", String(!this.customizationOpen));
    this.ui.pause.classList.toggle("hidden", this.phase !== "paused");
    this.ui.crash.classList.toggle("hidden", this.phase !== "crashed");
    this.ui.finish.classList.toggle("hidden", this.phase !== "finished");
    this.ui.endlessSummary.classList.toggle("hidden", this.phase !== "endless_summary");
    this.canvas.classList.toggle("game-active", this.phase === "racing" || this.phase === "countdown");
  }

  private showToast(message: string, durationMs = 2400): void {
    this.toastSequence += 1;
    const sequence = this.toastSequence;
    this.ui.toast.textContent = message;
    this.ui.toast.classList.toggle("visible", Boolean(message));
    this.toastTimer = message ? durationMs / 1000 : 0;
    if (!message) return;
    window.setTimeout(() => {
      if (sequence !== this.toastSequence) return;
      this.ui.toast.classList.remove("visible");
    }, durationMs);
  }

  private showToastOnce(key: string, message: string): void {
    if (this.ui.toast.dataset.once === key || this.toastTimer > 2.4) return;
    this.ui.toast.dataset.once = key;
    this.showToast(message);
  }

  private resize = (): void => {
    this.width = Math.max(320, this.canvas.clientWidth);
    this.height = Math.max(360, this.canvas.clientHeight);
  };

  private getBestTime(
    courseId = this.selectedCourse.id,
    weatherId = this.activeWeather,
  ): number | null {
    const stored = window.localStorage.getItem(`${BEST_TIME_KEY_PREFIX}${courseId}:${weatherId}`);
    const value = Number(stored);
    if (stored !== null && Number.isFinite(value) && value > 0) return value;
    if (weatherId !== "DAMP") return null;
    const previousBest = window.localStorage.getItem(`${LEGACY_BEST_TIME_KEY_PREFIX}${courseId}`);
    const previousValue = Number(previousBest);
    if (previousBest !== null && Number.isFinite(previousValue) && previousValue > 0) {
      return previousValue;
    }
    if (courseId === "gavere-mudburg") {
      const legacy = Number(window.localStorage.getItem(LEGACY_BEST_TIME_KEY));
      if (Number.isFinite(legacy) && legacy > 0) return legacy;
    }
    return null;
  }

  private saveBestTime(): void {
    const best = this.getBestTime();
    const finalTime = this.elapsed + this.penalty;
    if (best !== null && best <= finalTime) return;
    window.localStorage.setItem(
      `${BEST_TIME_KEY_PREFIX}${this.selectedCourse.id}:${this.activeWeather}`,
      String(finalTime),
    );
  }

  private normalizeAngle(angle: number): number {
    return Math.atan2(Math.sin(angle), Math.cos(angle));
  }
}

function timestampDue(previous: number, now: number, interval: number): boolean {
  return now - previous >= interval;
}
