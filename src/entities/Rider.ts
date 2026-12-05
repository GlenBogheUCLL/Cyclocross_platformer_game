import { Body, Bodies, Composite, type Body as MatterBody, type Composite as MatterComposite } from "matter-js";
import { PHYSICS_CONFIG } from "../config/physicsConfig";
import type { InputState, RiderMode, SurfaceDefinition } from "../game/types";
import { kmhToGameSpeed } from "../game/units";

export class Rider {
  private currentMode: RiderMode = "riding";
  private runningBody: MatterBody | null = null;
  private staminaValue: number = PHYSICS_CONFIG.stamina.maximum;
  private staminaRateValue = 0;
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

  get staminaRate(): number {
    return this.staminaRateValue;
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
    this.staminaRateValue = 0;
    this.sprintLocked = false;
  }

  updateStamina(
    input: InputState,
    surface: SurfaceDefinition,
    slope: number,
  ): InputState {
    const config = PHYSICS_CONFIG.stamina;
    const running = this.currentMode === "running";
    const movingForward = running ? input.pedal || input.right : input.pedal;
    const activelyMoving = running ? movingForward || input.left : input.pedal;
    const sprintRequested =
      movingForward && (running ? input.sprint : surface.id !== "stairs" && input.bikeSprint);
    const sprinting = sprintRequested && !this.sprintLocked && this.staminaValue > 0;

    // CourseBuilder.slopeAt() returns screen-space radians (+y is down), so negate for terrain grade (+ = uphill, - = downhill).
    const slopeAngle = (-slope * 180) / Math.PI;
    const heavyTerrain =
      surface.id === "mud" || surface.id === "sand" || surface.id === "stairs";

    let rate = 0;
    if (sprinting) {
      rate = -config.sprintDrainPerSecond;
    } else if (heavyTerrain || slopeAngle > config.uphillPauseSlopeDeg) {
      rate = 0;
    } else if (slopeAngle < config.downhillRecoverySlopeDeg) {
      rate = config.downhillRecoveryPerSecond;
    } else {
      rate = activelyMoving ? config.normalRecoveryPerSecond : config.coastingRecoveryPerSecond;
    }

    const timeStep = 1 / PHYSICS_CONFIG.world.simulationStepsPerSecond;
    this.staminaRateValue = rate;
    this.staminaValue = Math.max(
      0,
      Math.min(config.maximum, this.staminaValue + this.staminaRateValue * timeStep),
    );

    if (this.staminaValue === 0) this.sprintLocked = true;
    if (this.sprintLocked && this.staminaValue >= config.sprintRecoveryThreshold) {
      this.sprintLocked = false;
    }

    if (this.staminaValue > 0 && !this.sprintLocked) return input;
    return {
      ...input,
      sprint: false,
      bikeSprint: false,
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
    runner.friction =
      (surface.id === "stairs" ? config.stairFriction : config.runFriction) * surface.grip;
    runner.frictionStatic =
      (surface.id === "stairs" ? 1 : config.runFrictionStatic) * surface.grip;
    const forward = input.pedal || input.right;
    const backward = input.left;
    const runningSpeedKmh = (input.sprint
      ? surface.runningSprintTopSpeedKmh
      : surface.runningTopSpeedKmh) * surface.runningSpeedMultiplier;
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
