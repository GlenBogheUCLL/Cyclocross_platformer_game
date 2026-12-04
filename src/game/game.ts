import { Body } from "matter-js";
import { Course } from "./course";
import { InputController } from "./input";
import { BikePhysics } from "./physics";
import { Renderer } from "./renderer";
import type { Checkpoint, GameSnapshot, InputState, RacePhase, SurfaceDefinition } from "./types";
import { gameSpeedToKmh } from "./units";

const BEST_TIME_KEY = "mudline:best-time:v1";
const FIXED_STEP_MS = 1000 / 60;
const MAX_STAMINA = 100;
const SPRINT_RECOVERY_THRESHOLD = 25;
const SPRINT_STAMINA_DRAIN = 22;
const CLIMB_STAMINA_DRAIN = 10;
const STAMINA_RECOVERY_RATE = 16;
const PEDAL_STAMINA_DRAIN = 1;
const RUNNING_STAMINA_DRAIN = 0.5;
const BOGGED_PEDAL_STAMINA_MULTIPLIER = 2.75;
const BOGGED_RUNNING_STAMINA_DRAIN = 1.5;
const BOGGED_RUNNING_SPRINT_STAMINA_DRAIN = 2;
const MUD_SAND_DISMOUNT_THRESHOLD_KMH = 12;
const EMPTY_BOG_PEDAL_POWER_SCALE = 0.15;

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
  private readonly course = new Course();
  private readonly physics = new BikePhysics(this.course);
  private readonly input = new InputController();
  private readonly renderer: Renderer;
  private readonly ui = {
    home: required<HTMLElement>("#home-overlay"),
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
    homeBest: required<HTMLElement>("#home-best-time"),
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
  private stamina = MAX_STAMINA;
  private sprintLockedUntilRecovery = false;
  private combo = 0;
  private comboDeadline = 0;
  private hopCharge = 0;
  private hopCharging = false;
  private vaultTimer = 0;
  private countdown = 0;
  private accumulator = 0;
  private cameraX = 0;
  private width = 1280;
  private height = 720;
  private lastFrame = 0;
  private lastUiUpdate = 0;
  private toastTimer = 0;
  private toastSequence = 0;
  private lastCheckpoint: Checkpoint = this.course.checkpoints[0]!;
  private checkpointIndex = 0;
  private airStyle = 0;
  private showFinishFlash = false;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.renderer = new Renderer(canvas);
    this.bindUi();
    this.readBestTime();
    this.resize();
    window.addEventListener("resize", this.resize);
    window.addEventListener("mudline:pause", this.pauseFromEvent);
    this.setOverlayVisibility();
    this.updateHud(true);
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
      this.updateHud(false);
    }
  }

  private simulateStep(): void {
    const input = this.input.read();
    const playerX = this.physics.riderX;
    const zone = this.course.zoneAt(playerX);
    const surface = this.course.surfaceAt(playerX);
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
      this.vaultTimer = obstacle ? 0.62 : 0;
      if (obstacle) this.showToast("CLEAN VAULT");
    } else if (this.physics.riderMode === "riding") {
      if (input.hopPressed && this.physics.isGrounded) {
        this.hopCharging = true;
        this.hopCharge = 0;
      }
      if (this.hopCharging && input.hopHeld && this.physics.isGrounded) {
        this.hopCharge = Math.min(1, this.hopCharge + FIXED_STEP_MS / 720);
      }
      if (input.hopReleased && this.hopCharging) {
        this.physics.hop(this.hopCharge);
        this.hopCharging = false;
      }
    }

    const physicsInput = this.updateStamina(input, surface, slope);
    this.physics.update(physicsInput, surface, slope);
    this.vaultTimer = Math.max(0, this.vaultTimer - FIXED_STEP_MS / 1000);
    this.updateObstacles();
    this.collectTokens();
    this.updateCheckpoint();
    this.checkLanding();
    this.checkFinish();
    this.airStyle += !this.physics.isGrounded && this.physics.riderMode === "riding" ? Math.abs(input.lean) / 60 : 0;
    if (this.physics.isGrounded && this.physics.riderMode === "riding" && !this.hopCharging) this.hopCharge = 0;

    if (zone.surface === "mud" && this.physics.riderMode === "running" && Math.abs(this.physics.bikeState.speed) > 0.2) {
      this.showToastOnce("mud-run", "FOOTWORK: MUD IMMUNITY");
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
          Body.setVelocity(runner, { x: Math.min(0.35, runner.velocity.x), y: runner.velocity.y });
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
    const next = this.course.checkpoints[this.checkpointIndex + 1];
    if (!next || x < next.x) return;
    this.checkpointIndex += 1;
    this.lastCheckpoint = next;
    this.showToast(`CHECKPOINT ${String(next.id).padStart(2, "0")} · ${next.label}`);
  }

  private checkLanding(): void {
    const landing = this.physics.takeLanding();
    if (!landing) return;
    const mismatch = Math.abs(this.normalizeAngle(landing.angle - landing.slope));
    if (mismatch > 0.92) {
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
    const target = clamp(this.physics.riderX - this.width * 0.34, 0, this.course.finishX - this.width * 0.67);
    this.cameraX += (target - this.cameraX) * 0.12;
  }

  private render(): void {
    const x = this.physics.riderX;
    const surface = this.course.surfaceAt(x);
    const snapshot: GameSnapshot = {
      width: this.width,
      height: this.height,
      cameraX: this.cameraX,
      verticalOffset: this.height * 0.72 - 540,
      phase: this.phase,
      mode: this.physics.riderMode,
      bike: this.physics.bikeState,
      elapsed: this.elapsed,
      penalty: this.penalty,
      progress: clamp(x / this.course.finishX, 0, 1),
      score: this.score,
      combo: this.combo,
      surface,
      zones: this.course.zones,
      obstacles: this.course.obstacles,
      collectibles: this.course.collectibles,
      checkpoints: this.course.checkpoints,
      lastCheckpoint: this.lastCheckpoint,
      finishX: this.course.finishX,
      hopCharge: this.hopCharge,
      vaulting: this.vaultTimer > 0,
      speedPulse: Math.abs(this.physics.bikeState.speed),
      showFinishFlash: this.showFinishFlash,
    };
    this.renderer.render(snapshot);
  }

  private updateHud(force: boolean): void {
    const x = this.physics.riderX;
    const surface = this.course.surfaceAt(x);
    const speed = this.physics.bikeState.speed;
    const speedKmh = gameSpeedToKmh(Math.abs(speed));
    const kmh = Math.max(0, Math.round(speedKmh));
    const bogTerrain = surface.id === "mud" || surface.id === "sand";
    const bogged =
      this.physics.riderMode === "riding" &&
      bogTerrain &&
      speedKmh < MUD_SAND_DISMOUNT_THRESHOLD_KMH;
    const progress = clamp(x / this.course.finishX, 0, 1);
    this.ui.timer.textContent = formatTime(this.elapsed + this.penalty);
    this.ui.speed.textContent = String(kmh).padStart(2, "0");
    this.ui.speedFill.style.width = `${clamp(kmh / 55, 0, 1) * 100}%`;
    const staminaPercent = Math.round(this.stamina);
    this.ui.staminaValue.textContent = `${staminaPercent}%`;
    this.ui.staminaFill.style.width = `${staminaPercent}%`;
    this.ui.staminaCard.setAttribute("aria-valuenow", String(staminaPercent));
    const staminaText = this.sprintLockedUntilRecovery
        ? `${staminaPercent}% stamina; sprint locked until ${SPRINT_RECOVERY_THRESHOLD}%`
        : `${staminaPercent}% stamina`;
    this.ui.staminaCard.setAttribute(
      "aria-valuetext",
      bogged ? `${staminaText}; bogged down, running is faster` : staminaText,
    );
    this.ui.staminaStatus.textContent = this.sprintLockedUntilRecovery
      ? `RECOVER TO ${SPRINT_RECOVERY_THRESHOLD}%`
      : staminaPercent <= 25
        ? "LOW"
        : "READY";
    this.ui.staminaCard.classList.toggle("stamina-low", staminaPercent <= 25 && staminaPercent > 0);
    this.ui.staminaCard.classList.toggle("stamina-empty", staminaPercent === 0);
    this.ui.staminaCard.classList.toggle("stamina-bogged", bogged);
    this.ui.state.textContent = this.physics.riderMode === "riding" ? "ON BIKE" : "CARRYING BIKE";
    this.ui.surface.textContent = surface.label;
    this.ui.traction.textContent = bogged
      ? "BOGGED · RUN FASTER"
      : this.physics.riderMode === "running"
        ? "MUD IMMUNITY"
        : this.course.zoneAt(x).surface === "mud"
          ? `DRAG ${Math.round((1 - surface.rollingRetentionPerSecond) * 1000) / 10}%`
          : `GRIP ${Math.round(surface.grip * 100)}%`;
    this.ui.score.textContent = String(this.score).padStart(5, "0");
    this.ui.combo.textContent = this.combo > 1 ? `${this.combo}× LINE STREAK` : "";
    this.ui.progress.style.width = `${progress * 100}%`;
    this.ui.marker.style.left = `${progress * 100}%`;
    this.ui.checkpoint.textContent = this.lastCheckpoint.id === 1 ? "START SECTION" : `CHECKPOINT ${String(this.lastCheckpoint.id).padStart(2, "0")}`;
    this.ui.penalty.textContent = this.penalty > 0 ? `+${this.penalty}.0` : "";
    this.ui.split.textContent = `BEST ${this.getBestTime() === null ? "—:—" : formatTime(this.getBestTime()!, false)}`;
    this.ui.pauseButton.disabled = this.phase === "home" || this.phase === "finished";
    const zone = this.course.zoneAt(x);
    this.ui.status.textContent = this.phase === "home" ? "READY AT THE LINE" : `${zone.label} · ${Math.round(progress * 100)}%`;
    if (force) this.ui.homeBest.textContent = this.getBestTime() === null ? "—:—.—" : formatTime(this.getBestTime()!);
  }

  private updateStamina(input: InputState, surface: SurfaceDefinition, slope: number): InputState {
    const running = this.physics.riderMode === "running";
    const movingForward = running ? input.pedal || input.right : input.pedal;
    const sprintRequested =
      movingForward && (running ? input.sprint : surface.id !== "stairs" && input.bikeSprint);
    const sprinting = sprintRequested && !this.sprintLockedUntilRecovery && this.stamina > 0;
    const climbing = movingForward && slope < -0.08;
    const bogTerrain = surface.id === "mud" || surface.id === "sand";
    const terrainMultiplier = surface.id === "mud" ? 1.8 : surface.id === "sand" ? 1.5 : 1;
    const groundedBikePedaling =
      !running &&
      input.pedal &&
      this.physics.isGrounded &&
      surface.id !== "stairs";
    const pedalDrain = groundedBikePedaling
      ? PEDAL_STAMINA_DRAIN * (bogTerrain ? BOGGED_PEDAL_STAMINA_MULTIPLIER : 1)
      : 0;
    const runningDrain =
      running && movingForward
        ? bogTerrain
          ? sprinting
            ? BOGGED_RUNNING_SPRINT_STAMINA_DRAIN
            : BOGGED_RUNNING_STAMINA_DRAIN
          : sprinting
            ? SPRINT_STAMINA_DRAIN
            : RUNNING_STAMINA_DRAIN
        : 0;
    const bikeSprintDrain = !running && sprinting ? SPRINT_STAMINA_DRAIN * terrainMultiplier : 0;
    const exertionRate =
      pedalDrain +
      runningDrain +
      bikeSprintDrain +
      (climbing ? CLIMB_STAMINA_DRAIN * terrainMultiplier : 0);

    if (exertionRate > 0) {
      this.stamina = Math.max(
        0,
        this.stamina - exertionRate * (FIXED_STEP_MS / 1000),
      );
    } else {
      this.stamina = Math.min(
        MAX_STAMINA,
        this.stamina + STAMINA_RECOVERY_RATE * (FIXED_STEP_MS / 1000),
      );
    }

    if (this.stamina === 0) this.sprintLockedUntilRecovery = true;
    if (this.sprintLockedUntilRecovery && this.stamina >= SPRINT_RECOVERY_THRESHOLD) {
      this.sprintLockedUntilRecovery = false;
    }

    if (this.stamina > 0 && !this.sprintLockedUntilRecovery) return input;
    const pedalPowerScale =
      !running && bogTerrain && this.stamina === 0
        ? EMPTY_BOG_PEDAL_POWER_SCALE
        : undefined;
    return {
      ...input,
      sprint: false,
      bikeSprint: false,
      ...(pedalPowerScale === undefined ? {} : { pedalPowerScale }),
    };
  }

  private updateFinishScreen(): void {
    const best = this.getBestTime();
    this.ui.finishTime.textContent = formatTime(this.elapsed + this.penalty);
    this.ui.finishScore.textContent = String(this.score).padStart(5, "0");
    this.ui.finishBest.textContent = best === null ? "—:—.—" : formatTime(best);
    this.ui.finishMessage.textContent =
      best !== null && this.elapsed <= best
        ? "Personal best. That line was yours."
        : "A clean run. There's always a faster line.";
    this.ui.homeBest.textContent = best === null ? "—:—.—" : formatTime(best);
  }

  private bindUi(): void {
    required<HTMLButtonElement>("#start-button").addEventListener("click", () => this.beginRace());
    required<HTMLButtonElement>("#resume-button").addEventListener("click", () => this.resume());
    required<HTMLButtonElement>("#restart-button").addEventListener("click", () => this.beginRace());
    required<HTMLButtonElement>("#crash-restart-button").addEventListener("click", () => this.beginRace());
    required<HTMLButtonElement>("#recover-button").addEventListener("click", () => this.recover());
    required<HTMLButtonElement>("#again-button").addEventListener("click", () => this.beginRace());
    this.ui.pauseButton.addEventListener("click", () => this.pause());
    window.addEventListener("keydown", (event) => {
      if (event.code === "Enter" && this.phase === "home") this.beginRace();
      if (event.code === "KeyR" && this.phase === "crashed") this.recover();
      if (event.code === "KeyR" && (this.phase === "racing" || this.phase === "paused")) this.beginRace();
    });
  }

  private beginRace(): void {
    this.course.reset();
    this.physics.resetAt(150, this.course.heightAt(150));
    this.phase = "countdown";
    this.elapsed = 0;
    this.penalty = 0;
    this.score = 0;
    this.stamina = MAX_STAMINA;
    this.sprintLockedUntilRecovery = false;
    this.combo = 0;
    this.comboDeadline = 0;
    this.hopCharge = 0;
    this.hopCharging = false;
    this.vaultTimer = 0;
    this.countdown = 3;
    this.accumulator = 0;
    this.cameraX = 0;
    this.lastCheckpoint = this.course.checkpoints[0]!;
    this.checkpointIndex = 0;
    this.airStyle = 0;
    this.ui.countdown.textContent = "3";
    this.setOverlayVisibility();
    this.updateHud(true);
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
    this.ui.pause.classList.toggle("hidden", this.phase !== "paused");
    this.ui.crash.classList.toggle("hidden", this.phase !== "crashed");
    this.ui.finish.classList.toggle("hidden", this.phase !== "finished");
    this.canvas.classList.toggle("game-active", this.phase === "racing" || this.phase === "countdown");
  }

  private showToast(message: string): void {
    this.toastSequence += 1;
    const sequence = this.toastSequence;
    this.ui.toast.textContent = message;
    this.ui.toast.classList.toggle("visible", Boolean(message));
    this.toastTimer = 2.4;
    if (!message) return;
    window.setTimeout(() => {
      if (sequence !== this.toastSequence) return;
      this.ui.toast.classList.remove("visible");
    }, 2400);
  }

  private showToastOnce(key: string, message: string): void {
    if (this.ui.toast.dataset.once === key) return;
    this.ui.toast.dataset.once = key;
    this.showToast(message);
  }

  private resize = (): void => {
    this.width = Math.max(320, this.canvas.clientWidth);
    this.height = Math.max(360, this.canvas.clientHeight);
  };

  private getBestTime(): number | null {
    const value = Number(window.localStorage.getItem(BEST_TIME_KEY));
    return Number.isFinite(value) && value > 0 ? value : null;
  }

  private readBestTime(): void {
    const best = this.getBestTime();
    this.ui.homeBest.textContent = best === null ? "—:—.—" : formatTime(best);
  }

  private saveBestTime(): void {
    const best = this.getBestTime();
    const finalTime = this.elapsed + this.penalty;
    if (best !== null && best <= finalTime) return;
    window.localStorage.setItem(BEST_TIME_KEY, String(finalTime));
  }

  private normalizeAngle(angle: number): number {
    return Math.atan2(Math.sin(angle), Math.cos(angle));
  }
}

function timestampDue(previous: number, now: number, interval: number): boolean {
  return now - previous >= interval;
}
