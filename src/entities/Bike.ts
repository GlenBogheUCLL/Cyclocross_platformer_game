import {
  Body,
  Bodies,
  Composite,
  Constraint,
  Engine,
  type Body as MatterBody,
  type Constraint as MatterConstraint,
} from "matter-js";
import { PHYSICS_CONFIG } from "../config/physicsConfig";
import type { CourseBuilder } from "../world/CourseBuilder";
import type { BikeState, InputState, RiderMode, SurfaceDefinition } from "../game/types";
import { Rider } from "./Rider";
import { kmhToGameSpeed } from "../game/units";

const BIKE_CONFIG = PHYSICS_CONFIG.bike;

export interface LandingEvent {
  airTime: number;
  angle: number;
  slope: number;
}

export class Bike {
  readonly engine: Engine;
  readonly chassis: MatterBody;
  readonly frontWheel: MatterBody;
  readonly rearWheel: MatterBody;

  private readonly frontHubMount: MatterConstraint;
  private readonly rearHubMount: MatterConstraint;
  private grounded = false;
  private airTime = 0;
  private slope = 0;
  private previousGrounded = false;
  private pendingLanding: LandingEvent | null = null;
  private lean = 0;
  private sprinting = false;
  private stairStepIndex = -1;
  private weatherBumpTimer = 0;

  constructor(
    private readonly course: CourseBuilder,
    private readonly rider = new Rider(),
  ) {
    this.engine = Engine.create({
      enableSleeping: false,
      gravity: {
        x: PHYSICS_CONFIG.world.gravityX,
        y: PHYSICS_CONFIG.world.gravityY,
        scale: PHYSICS_CONFIG.world.gravityScale,
      },
    });
    this.engine.positionIterations = PHYSICS_CONFIG.world.positionIterations;
    this.engine.velocityIterations = PHYSICS_CONFIG.world.velocityIterations;
    this.course.build(this.engine);

    this.chassis = Bodies.rectangle(
      150,
      485,
      BIKE_CONFIG.frameWidth,
      BIKE_CONFIG.frameHeight,
      {
        density: BIKE_CONFIG.frameDensity,
        friction: BIKE_CONFIG.frameFriction,
        frictionAir: BIKE_CONFIG.frameFrictionAir,
        restitution: BIKE_CONFIG.frameRestitution,
        chamfer: { radius: BIKE_CONFIG.frameChamferRadius },
        label: "bike:frame",
      },
    );
    this.frontWheel = this.makeWheel(
      150 + BIKE_CONFIG.wheelHalfbase,
      521,
      "bike:front-wheel",
    );
    this.rearWheel = this.makeWheel(
      150 - BIKE_CONFIG.wheelHalfbase,
      521,
      "bike:rear-wheel",
    );
    // Lock each hub to the frame; tire collisions provide the small amount of compliance.
    this.frontHubMount = Constraint.create({
      bodyA: this.chassis,
      bodyB: this.frontWheel,
      pointA: { x: BIKE_CONFIG.wheelHalfbase, y: BIKE_CONFIG.frameToHubY },
      pointB: { x: 0, y: 0 },
      length: 0,
      stiffness: BIKE_CONFIG.hubStiffness,
      label: "bike:front-hub",
    });
    this.rearHubMount = Constraint.create({
      bodyA: this.chassis,
      bodyB: this.rearWheel,
      pointA: { x: -BIKE_CONFIG.wheelHalfbase, y: BIKE_CONFIG.frameToHubY },
      pointB: { x: 0, y: 0 },
      length: 0,
      stiffness: BIKE_CONFIG.hubStiffness,
      label: "bike:rear-hub",
    });
    Composite.add(this.engine.world, [
      this.chassis,
      this.frontWheel,
      this.rearWheel,
      this.frontHubMount,
      this.rearHubMount,
    ]);
    this.grounded = true;
    this.previousGrounded = true;
  }

  get bikeState(): BikeState {
    const activeBody = this.rider.mode === "running" ? this.rider.body : this.chassis;
    return {
      chassis: this.chassis,
      frontWheel: this.frontWheel,
      rearWheel: this.rearWheel,
      runner: this.rider.body,
      mode: this.rider.mode,
      grounded: this.grounded,
      speed: activeBody?.velocity.x ?? 0,
      angle: this.chassis.angle,
      lean: this.lean,
      sprinting: this.sprinting,
      airTime: this.airTime,
      slope: this.slope,
    };
  }

  get isGrounded(): boolean {
    return this.grounded;
  }

  get riderMode(): RiderMode {
    return this.rider.mode;
  }

  get riderX(): number {
    return this.rider.mode === "running"
      ? this.rider.body?.position.x ?? this.chassis.position.x
      : this.chassis.position.x;
  }

  get riderY(): number {
    return this.rider.mode === "running"
      ? this.rider.body?.position.y ?? this.chassis.position.y
      : this.chassis.position.y;
  }

  update(input: InputState, surface: SurfaceDefinition, terrainSlope: number, deltaScale = 1): void {
    this.pendingLanding = null;
    this.previousGrounded = this.grounded;
    this.slope = terrainSlope;
    this.lean = this.rider.mode === "riding" ? input.lean : 0;
    const startingBikeSpeed = this.chassis.velocity.x;
    const bogTerrain = surface.id === "mud" || surface.id === "sand";
    this.sprinting = this.rider.mode === "riding" && input.pedal && input.bikeSprint && surface.id !== "stairs";

    if (this.rider.mode === "riding") {
      this.updateBikeVelocity(input, surface, terrainSlope, deltaScale);
      this.updateBikeLean(input, deltaScale);
    } else {
      this.rider.updateRunningVelocity(input, surface, terrainSlope, deltaScale);
    }

    Engine.update(
      this.engine,
      1000 / PHYSICS_CONFIG.world.simulationStepsPerSecond * deltaScale,
    );
    this.updateGrounding();
    this.applyWeatherBump(surface, deltaScale);
    if (this.rider.mode === "riding" && bogTerrain && !input.brake && startingBikeSpeed > 0) {
      const slopeAdjustedSpeed =
        startingBikeSpeed + Math.sin(terrainSlope) * BIKE_CONFIG.slopeGravity * deltaScale;
      const rollingSpeedFloor =
        slopeAdjustedSpeed * Math.pow(surface.rollingRetentionPerSecond, deltaScale / 60);
      if (this.chassis.velocity.x < rollingSpeedFloor) {
        Body.setVelocity(this.chassis, {
          x: rollingSpeedFloor,
          y: this.chassis.velocity.y,
        });
      }
    }
    const uphillGrade = -terrainSlope;
    if (
      this.rider.mode === "riding" &&
      surface.id === "stairs" &&
      uphillGrade > BIKE_CONFIG.stairSlopeThreshold
    ) {
      const velocity = this.chassis.velocity.x;
      if (velocity > 0) {
        Body.setVelocity(this.chassis, {
          x: velocity * Math.pow(BIKE_CONFIG.stairUphillRetentionPerSecond, deltaScale / 60),
          y: this.chassis.velocity.y,
        });
      }
    } else if (
      this.rider.mode === "riding" &&
      input.pedal &&
      surface.id !== "stairs" &&
      !bogTerrain
    ) {
      const topSpeed = kmhToGameSpeed(
        this.sprinting ? surface.sprintTopSpeedKmh : surface.ridingTopSpeedKmh,
      );
      if (this.chassis.velocity.x > topSpeed) {
        Body.setVelocity(this.chassis, { x: topSpeed, y: this.chassis.velocity.y });
      }
    } else if (this.rider.mode === "riding" && input.pedal && bogTerrain) {
      const topSpeed = kmhToGameSpeed(surface.ridingTopSpeedKmh);
      const velocity = this.chassis.velocity.x;
      if (velocity > topSpeed) {
        if (startingBikeSpeed <= topSpeed) {
          Body.setVelocity(this.chassis, { x: topSpeed, y: this.chassis.velocity.y });
        }
      } else {
        const speed = Math.max(0, velocity);
        const approach = Math.min(
          1,
          BIKE_CONFIG.bogSpeedApproachPerStep * deltaScale,
        );
        Body.setVelocity(this.chassis, {
          x: speed + (topSpeed - speed) * approach,
          y: this.chassis.velocity.y,
        });
      }
    }
    if (
      this.rider.mode === "running" &&
      this.rider.body &&
      (surface.id === "stairs" || bogTerrain) &&
      this.grounded &&
      (input.pedal || input.right)
    ) {
      const runningSpeed = input.sprint
        ? surface.runningSprintTopSpeedKmh
        : surface.runningTopSpeedKmh;
      Body.setVelocity(this.rider.body, {
        x: kmhToGameSpeed(runningSpeed * surface.runningSpeedMultiplier),
        y: this.rider.body.velocity.y,
      });
    }
  }

  hop(power: number): boolean {
    if (this.rider.mode !== "riding" || !this.grounded) return false;
    const jump =
      PHYSICS_CONFIG.jump.baseHopVelocity +
      Math.max(0, Math.min(1, power)) * PHYSICS_CONFIG.jump.chargedHopVelocity;
    for (const body of [this.chassis, this.frontWheel, this.rearWheel]) {
      Body.setVelocity(body, { x: body.velocity.x, y: -jump });
    }
    this.grounded = false;
    this.airTime = 0;
    return true;
  }

  jumpRunning(vault = false): boolean {
    const jumped = this.rider.jumpRunning(this.grounded, vault);
    if (jumped) this.grounded = false;
    return jumped;
  }

  dismount(): boolean {
    if (!this.rider.dismount(this.engine.world, this.chassis)) return false;
    this.setBikeStored(true);
    this.sprinting = false;
    this.lean = 0;
    this.grounded = false;
    this.airTime = 0;
    return true;
  }

  mount(courseHeight: number): boolean {
    const runner = this.rider.body;
    if (!runner) return false;
    const x = runner.position.x;
    const runnerSpeed = this.rider.mount(this.engine.world);
    if (runnerSpeed === null) return false;
    this.sprinting = false;
    this.lean = 0;
    this.setBikeStored(false);
    this.placeBike(x, courseHeight);
    const boost =
      runnerSpeed > kmhToGameSpeed(PHYSICS_CONFIG.rider.mountBoostThresholdKmh)
        ? kmhToGameSpeed(PHYSICS_CONFIG.rider.mountBoostKmh)
        : 0;
    for (const body of [this.chassis, this.frontWheel, this.rearWheel]) {
      Body.setVelocity(body, { x: Math.max(0, runnerSpeed) + boost, y: 0 });
      Body.setAngularVelocity(body, 0);
    }
    this.grounded = true;
    this.airTime = 0;
    return true;
  }

  resetAt(x: number, courseHeight: number): void {
    this.rider.reset(this.engine.world);
    this.weatherBumpTimer = 0;
    this.sprinting = false;
    this.lean = 0;
    this.setBikeStored(false);
    this.placeBike(x, courseHeight);
    this.grounded = true;
    this.previousGrounded = true;
    this.airTime = 0;
    this.pendingLanding = null;
  }

  takeLanding(): LandingEvent | null {
    const result = this.pendingLanding;
    this.pendingLanding = null;
    return result;
  }

  addCrashImpulse(): void {
    if (this.rider.mode === "running" && this.rider.body) {
    Body.setVelocity(this.rider.body, {
      x: 0,
      y: -PHYSICS_CONFIG.jump.crashVerticalImpulse,
    });
      return;
    }
    Body.setVelocity(this.chassis, {
      x: this.chassis.velocity.x * BIKE_CONFIG.crashVelocityScale,
      y: -BIKE_CONFIG.crashVerticalImpulse,
    });
    Body.setAngularVelocity(this.chassis, BIKE_CONFIG.crashAngularImpulse);
  }

  private makeWheel(x: number, y: number, label: string): MatterBody {
    return Bodies.circle(x, y, BIKE_CONFIG.wheelRadius, {
      density: BIKE_CONFIG.wheelDensity,
      friction: BIKE_CONFIG.wheelFriction,
      frictionStatic: BIKE_CONFIG.wheelFrictionStatic,
      frictionAir: BIKE_CONFIG.wheelFrictionAir,
      restitution: BIKE_CONFIG.wheelRestitution,
      label,
    });
  }

  private updateBikeVelocity(input: InputState, surface: SurfaceDefinition, slope: number, deltaScale: number): void {
    let velocity = this.chassis.velocity.x;
    const sprinting = input.bikeSprint && input.pedal && surface.id !== "stairs";
    // Canvas y increases downward, so a climb to the right has a negative screen-space slope.
    const uphillGrade = -slope;
    const stairUphill =
      surface.id === "stairs" && uphillGrade > BIKE_CONFIG.stairSlopeThreshold;
    const bogTerrain = surface.id === "mud" || surface.id === "sand";
    let driveSpeedPenalty = 0;
    const iceSprint = surface.id === "ice" && sprinting;
    if (surface.id === "stairs") {
      if (uphillGrade < -BIKE_CONFIG.stairSlopeThreshold) {
        velocity +=
          Math.sin(slope) * BIKE_CONFIG.slopeGravity * BIKE_CONFIG.stairDownhillGravityScale * deltaScale;
        velocity *= Math.pow(surface.rollingRetentionPerSecond, deltaScale / 60);
      }
      this.applyStairChatter(uphillGrade);
    } else {
      if (input.pedal) {
        const topSpeed = kmhToGameSpeed(
          sprinting ? surface.sprintTopSpeedKmh : surface.ridingTopSpeedKmh,
        );
        driveSpeedPenalty = Math.max(0, 1 - Math.max(0, velocity) / topSpeed);
        const pedalAcceleration = bogTerrain
          ? BIKE_CONFIG.bogPedalAcceleration
          : sprinting
            ? BIKE_CONFIG.sprintPedalAcceleration
            : BIKE_CONFIG.regularPedalAcceleration;
        velocity +=
          pedalAcceleration *
          surface.grip *
          (iceSprint ? BIKE_CONFIG.iceSprintTractionScale : 1) *
          driveSpeedPenalty *
          deltaScale;
      }

      velocity += Math.sin(slope) * BIKE_CONFIG.slopeGravity * deltaScale;
      velocity *= Math.pow(surface.rollingRetentionPerSecond, deltaScale / 60);
    }

    if (input.pedal && !stairUphill) {
      const pedalSpin = bogTerrain
        ? BIKE_CONFIG.bogPedalSpin * surface.grip * driveSpeedPenalty
        : BIKE_CONFIG.regularPedalSpin;
      const weatherWheelSpin =
        surface.id !== "ice" &&
        (sprinting || (surface.grip <= 0.2 && surface.wheelSpinMultiplier > 0))
          ? surface.wheelSpinMultiplier
          : 0;
      const angular =
        Math.min(
          BIKE_CONFIG.maxWheelAngularVelocity,
          Math.abs(velocity) / BIKE_CONFIG.wheelRadius +
            (iceSprint
              ? BIKE_CONFIG.iceSprintWheelSpinAngularVelocity
              : pedalSpin + weatherWheelSpin),
        );
      Body.setAngularVelocity(this.rearWheel, angular);
    } else if (stairUphill) {
      Body.setAngularVelocity(this.rearWheel, 0);
    }
    if (input.brake) {
      velocity =
        Math.abs(velocity) < kmhToGameSpeed(BIKE_CONFIG.brakeStopSpeedKmh)
          ? 0
          : velocity -
            Math.sign(velocity) *
              BIKE_CONFIG.brakeAcceleration *
              (surface.brakeMultiplier ?? 1) *
              deltaScale;
    }

    const reverseSpeedLimit = kmhToGameSpeed(BIKE_CONFIG.reverseSpeedLimitKmh);
    const downhillSpeedLimit = kmhToGameSpeed(BIKE_CONFIG.maxDownhillSpeedKmh);
    const activeSpeedLimit =
      input.pedal && surface.id !== "stairs" && !bogTerrain
        ? kmhToGameSpeed(sprinting ? surface.sprintTopSpeedKmh : surface.ridingTopSpeedKmh)
        : downhillSpeedLimit;
    velocity = Math.max(-reverseSpeedLimit, Math.min(activeSpeedLimit, velocity));
    Body.setVelocity(this.chassis, { x: velocity, y: this.chassis.velocity.y });
    this.frontWheel.friction = surface.grip;
    this.rearWheel.friction = stairUphill ? BIKE_CONFIG.minimumFriction : surface.grip;
    this.frontWheel.frictionStatic = Math.min(
      BIKE_CONFIG.maximumFriction,
      surface.grip + BIKE_CONFIG.frictionStaticBonus,
    );
    this.rearWheel.frictionStatic = stairUphill
      ? BIKE_CONFIG.minimumFriction
      : Math.min(
          BIKE_CONFIG.maximumFriction,
          surface.grip + BIKE_CONFIG.frictionStaticBonus,
        );
    if (!input.pedal && surface.id !== "stairs") {
      Body.setAngularVelocity(
        this.rearWheel,
        this.rearWheel.angularVelocity *
          Math.pow(surface.rollingRetentionPerSecond, deltaScale / 60),
      );
    }
  }

  private updateBikeLean(input: InputState, deltaScale: number): void {
    if (!this.grounded) {
      if (input.lean !== 0) {
        Body.setAngularVelocity(
          this.chassis,
          input.lean * BIKE_CONFIG.airLeanAngularVelocity * deltaScale,
        );
      }
    } else {
      const speed = this.chassis.velocity.x;
      const weightShiftAngle =
        input.lean < 0
          ? speed > BIKE_CONFIG.weightShiftSpeedThreshold
            ? BIKE_CONFIG.weightShiftBackwardFast
            : BIKE_CONFIG.weightShiftBackwardSlow
          : input.lean > 0
            ? BIKE_CONFIG.weightShiftForward
            : 0;
      const targetAngle = Math.max(
        -BIKE_CONFIG.maximumLeanAngle,
        Math.min(BIKE_CONFIG.maximumLeanAngle, this.slope + weightShiftAngle),
      );
      const pitchRate = Math.max(
        -BIKE_CONFIG.groundedPitchRate,
        Math.min(
          BIKE_CONFIG.groundedPitchRate,
          (targetAngle - this.chassis.angle) * BIKE_CONFIG.groundedPitchCorrection * deltaScale,
        ),
      );
      Body.setAngularVelocity(this.chassis, pitchRate);
    }
  }

  private applyStairChatter(uphillGrade: number): void {
    const stepIndex = Math.floor(this.chassis.position.x / BIKE_CONFIG.stairStepWidth);
    if (stepIndex === this.stairStepIndex) return;
    this.stairStepIndex = stepIndex;
    if (Math.abs(uphillGrade) < BIKE_CONFIG.stairSlopeThreshold) return;

    const bump = uphillGrade > BIKE_CONFIG.stairSlopeThreshold
      ? BIKE_CONFIG.stairUphillBump
      : BIKE_CONFIG.stairDownhillBump;
    for (const wheel of [this.frontWheel, this.rearWheel]) {
      Body.setVelocity(wheel, {
        x: wheel.velocity.x,
        y: Math.min(wheel.velocity.y, -bump),
      });
    }
  }

  private applyWeatherBump(surface: SurfaceDefinition, deltaScale: number): void {
    if (
      this.rider.mode !== "riding" ||
      !this.grounded ||
      surface.id !== "mud" ||
      surface.vibration <= 0 ||
      Math.abs(this.chassis.velocity.x) < 0.5
    ) {
      this.weatherBumpTimer = 0;
      return;
    }

    this.weatherBumpTimer += deltaScale / PHYSICS_CONFIG.world.simulationStepsPerSecond;
    if (this.weatherBumpTimer < 0.32) return;
    this.weatherBumpTimer = 0;
    for (const wheel of [this.frontWheel, this.rearWheel]) {
      Body.setVelocity(wheel, {
        x: wheel.velocity.x,
        y: Math.min(wheel.velocity.y, -surface.vibration),
      });
    }
  }

  private updateGrounding(): void {
    if (this.rider.mode === "running" && this.rider.body) {
      const body = this.rider.body;
      const ground = this.course.heightAt(body.position.x);
      this.grounded =
        body.position.y + PHYSICS_CONFIG.rider.bodyRadius >= ground - PHYSICS_CONFIG.rider.groundAboveTolerance &&
        body.position.y + PHYSICS_CONFIG.rider.bodyRadius < ground + PHYSICS_CONFIG.rider.groundBelowTolerance;
      if (!this.grounded) {
        this.airTime += 1 / PHYSICS_CONFIG.world.simulationStepsPerSecond;
      }
    } else {
      const frontGround = this.wheelOnGround(this.frontWheel);
      const rearGround = this.wheelOnGround(this.rearWheel);
      this.grounded = frontGround || rearGround;
      if (!this.grounded) {
        this.airTime += 1 / PHYSICS_CONFIG.world.simulationStepsPerSecond;
      }
      if (
        !this.previousGrounded &&
        this.grounded &&
        this.airTime > PHYSICS_CONFIG.jump.landingMinimumAirTimeSeconds
      ) {
        this.pendingLanding = {
          airTime: this.airTime,
          angle: this.chassis.angle,
          slope: this.course.slopeAt(this.chassis.position.x),
        };
        this.airTime = 0;
      } else if (this.grounded) {
        this.airTime = 0;
      }
    }
  }

  private wheelOnGround(wheel: MatterBody): boolean {
    const ground = this.course.heightAt(wheel.position.x);
    const bottom = wheel.position.y + BIKE_CONFIG.wheelRadius;
    return (
      bottom >= ground - BIKE_CONFIG.wheelGroundToleranceAbove &&
      bottom < ground + BIKE_CONFIG.wheelGroundToleranceBelow
    );
  }

  private setBikeStored(stored: boolean): void {
    for (const [body, mask] of [
      [this.chassis, BIKE_CONFIG.frameMask],
      [this.frontWheel, BIKE_CONFIG.wheelMask],
      [this.rearWheel, BIKE_CONFIG.wheelMask],
    ] as const) {
      Body.setStatic(body, stored);
      body.collisionFilter.mask = stored ? 0 : mask;
    }
  }

  private placeBike(x: number, ground: number): void {
    const frontX = x + BIKE_CONFIG.wheelHalfbase;
    const rearX = x - BIKE_CONFIG.wheelHalfbase;
    Body.setPosition(this.chassis, { x, y: ground - BIKE_CONFIG.chassisGroundOffset });
    Body.setPosition(this.frontWheel, {
      x: frontX,
      y: this.course.heightAt(frontX) - BIKE_CONFIG.wheelRadius,
    });
    Body.setPosition(this.rearWheel, {
      x: rearX,
      y: this.course.heightAt(rearX) - BIKE_CONFIG.wheelRadius,
    });
    Body.setAngle(this.chassis, 0);
    Body.setAngle(this.frontWheel, 0);
    Body.setAngle(this.rearWheel, 0);
  }
}
