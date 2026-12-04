import { Body, Bodies, Composite, type Body as MatterBody, type Composite as MatterComposite } from "matter-js";
import { PHYSICS_CONFIG } from "../config/physicsConfig";
import type { InputState, RiderMode, SurfaceDefinition } from "../game/types";
import { kmhToGameSpeed } from "../game/units";

export class Rider {
  private currentMode: RiderMode = "riding";
  private runningBody: MatterBody | null = null;
  private staminaValue: number = PHYSICS_CONFIG.stamina.maximum;
  private sprintLocked = false;

  get mode(): RiderMode {
    return this.currentMode;
  }

  get body(): MatterBody | null {
    return this.runningBody;
  }

  get stamina(): number {
    return this.staminaValue;
  }

  get sprintLockedUntilRecovery(): boolean {
    return this.sprintLocked;
  }

  dismount(world: MatterComposite, bikeChassis: MatterBody): boolean {
    if (this.currentMode !== "riding" || this.runningBody) return false;
    const config = PHYSICS_CONFIG.rider;
    this.runningBody = Bodies.circle(
      bikeChassis.position.x,
      bikeChassis.position.y + config.dismountBodyOffsetY,
      config.bodyRadius,
      {
        density: config.bodyDensity,
        friction: config.runFriction,
        frictionAir: config.runFrictionAir,
        restitution: config.bodyRestitution,
        label: "rider:running",
      },
    );
    Body.setVelocity(this.runningBody, {
      x: Math.max(-2, bikeChassis.velocity.x * config.dismountSpeedScale),
      y: Math.min(0, bikeChassis.velocity.y),
    });
    Composite.add(world, this.runningBody);
    this.currentMode = "running";
    return true;
  }

  mount(world: MatterComposite): number | null {
    if (this.currentMode !== "running" || !this.runningBody) return null;
    const speed = this.runningBody.velocity.x;
    Composite.remove(world, this.runningBody);
    this.runningBody = null;
    this.currentMode = "riding";
    return speed;
  }

  reset(world: MatterComposite): void {
    if (this.runningBody) Composite.remove(world, this.runningBody);
    this.runningBody = null;
    this.currentMode = "riding";
  }

  resetStamina(): void {
    this.staminaValue = PHYSICS_CONFIG.stamina.maximum;
    this.sprintLocked = false;
  }

  updateStamina(
    input: InputState,
    surface: SurfaceDefinition,
    slope: number,
    grounded: boolean,
  ): InputState {
    const config = PHYSICS_CONFIG.stamina;
    const running = this.currentMode === "running";
    const movingForward = running ? input.pedal || input.right : input.pedal;
    const sprintRequested =
      movingForward && (running ? input.sprint : surface.id !== "stairs" && input.bikeSprint);
    const sprinting = sprintRequested && !this.sprintLocked && this.staminaValue > 0;
    const climbing =
      movingForward && slope < -PHYSICS_CONFIG.rider.climbingSlopeThreshold;
    const bogTerrain = surface.id === "mud" || surface.id === "sand";
    const groundedBikePedaling =
      !running && input.pedal && grounded && surface.id !== "stairs";
    const pedalDrain = groundedBikePedaling
      ? config.pedalDrainPerSecond * (bogTerrain ? surface.staminaDrainMultiplier : 1)
      : 0;
    const runningDrain =
      running && movingForward
        ? bogTerrain
          ? sprinting
            ? config.boggedRunningSprintDrainPerSecond
            : config.boggedRunningDrainPerSecond
          : sprinting
            ? config.sprintDrainPerSecond
            : config.runningDrainPerSecond
        : 0;
    const bikeSprintDrain = !running && sprinting
      ? config.sprintDrainPerSecond * surface.terrainEffortMultiplier
      : 0;
    const exertionRate =
      pedalDrain +
      runningDrain +
      bikeSprintDrain +
      (climbing ? config.climbDrainPerSecond * surface.terrainEffortMultiplier : 0);
    const timeStep = 1 / PHYSICS_CONFIG.world.simulationStepsPerSecond;

    if (exertionRate > 0) {
      this.staminaValue = Math.max(0, this.staminaValue - exertionRate * timeStep);
    } else {
      this.staminaValue = Math.min(config.maximum, this.staminaValue + config.recoveryPerSecond * timeStep);
    }

    if (this.staminaValue === 0) this.sprintLocked = true;
    if (this.sprintLocked && this.staminaValue >= config.sprintRecoveryThreshold) {
      this.sprintLocked = false;
    }

    if (this.staminaValue > 0 && !this.sprintLocked) return input;
    const pedalPowerScale =
      !running && bogTerrain && this.staminaValue === 0
        ? PHYSICS_CONFIG.bike.emptyBogPedalPowerScale
        : undefined;
    return {
      ...input,
      sprint: false,
      bikeSprint: false,
      ...(pedalPowerScale === undefined ? {} : { pedalPowerScale }),
    };
  }

  updateRunningVelocity(
    input: InputState,
    surface: SurfaceDefinition,
    slope: number,
    deltaScale: number,
  ): void {
    const runner = this.runningBody;
    if (!runner) return;
    const config = PHYSICS_CONFIG.rider;
    runner.friction = surface.id === "stairs" ? config.stairFriction : config.runFriction;
    runner.frictionStatic = surface.id === "stairs" ? 1 : config.runFrictionStatic;
    const forward = input.pedal || input.right;
    const backward = input.left;
    const runningSpeedKmh = input.sprint
      ? surface.runningSprintTopSpeedKmh
      : surface.runningTopSpeedKmh;
    const uphillMultiplier =
      slope < -config.climbingSlopeThreshold && surface.id !== "stairs"
        ? Math.max(
            config.uphillSpeedMinimumMultiplier,
            1 + Math.sin(slope) * config.uphillSpeedReductionScale,
          )
        : 1;
    const target = forward
      ? kmhToGameSpeed(runningSpeedKmh * uphillMultiplier)
      : backward
        ? -kmhToGameSpeed(config.runBackwardSpeedKmh)
        : 0;
    const acceleration = forward || backward ? config.runAcceleration : config.runCoastAcceleration;
    const nextVelocity =
      runner.velocity.x + (target - runner.velocity.x) * Math.min(1, acceleration * deltaScale);
    Body.setVelocity(runner, {
      x: Math.abs(nextVelocity) < config.backwardStopSpeed && !forward && !backward
        ? 0
        : nextVelocity,
      y: runner.velocity.y,
    });
  }

  jumpRunning(grounded: boolean, vault = false): boolean {
    if (this.currentMode !== "running" || !this.runningBody || !grounded) return false;
    const config = PHYSICS_CONFIG.rider;
    Body.setVelocity(this.runningBody, {
      x: this.runningBody.velocity.x + (vault ? config.vaultBoost : 0),
      y: -(vault ? config.vaultVelocity : config.jumpVelocity),
    });
    return true;
  }
}
