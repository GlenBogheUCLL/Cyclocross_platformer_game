import {
  Body,
  Bodies,
  Composite,
  Constraint,
  Engine,
  type Body as MatterBody,
  type Constraint as MatterConstraint,
} from "matter-js";
import type { Course } from "./course";
import type { BikeState, InputState, RiderMode, SurfaceDefinition } from "./types";

const WHEEL_RADIUS = 19;
const WHEEL_HALFBASE = 34;
const FRAME_TO_HUB_Y = 36;
const FRAME_MASK = 0x0001;
const WHEEL_MASK = 0x0001;

export interface LandingEvent {
  airTime: number;
  angle: number;
  slope: number;
}

export class BikePhysics {
  readonly engine: Engine;
  readonly chassis: MatterBody;
  readonly frontWheel: MatterBody;
  readonly rearWheel: MatterBody;

  private readonly frontHubMount: MatterConstraint;
  private readonly rearHubMount: MatterConstraint;
  private runner: MatterBody | null = null;
  private mode: RiderMode = "riding";
  private grounded = false;
  private airTime = 0;
  private slope = 0;
  private previousGrounded = false;
  private pendingLanding: LandingEvent | null = null;
  private lean = 0;
  private sprinting = false;

  constructor(private readonly course: Course) {
    this.engine = Engine.create({
      enableSleeping: false,
      gravity: { x: 0, y: 1.08, scale: 0.001 },
    });
    this.engine.positionIterations = 8;
    this.engine.velocityIterations = 6;
    this.course.build(this.engine);

    this.chassis = Bodies.rectangle(150, 485, 82, 21, {
      density: 0.004,
      friction: 0.035,
      frictionAir: 0.025,
      restitution: 0.02,
      chamfer: { radius: 5 },
      label: "bike:frame",
    });
    this.frontWheel = this.makeWheel(150 + WHEEL_HALFBASE, 521, "bike:front-wheel");
    this.rearWheel = this.makeWheel(150 - WHEEL_HALFBASE, 521, "bike:rear-wheel");
    // Lock each hub to the frame; tire collisions provide the small amount of compliance.
    this.frontHubMount = Constraint.create({
      bodyA: this.chassis,
      bodyB: this.frontWheel,
      pointA: { x: WHEEL_HALFBASE, y: FRAME_TO_HUB_Y },
      pointB: { x: 0, y: 0 },
      length: 0,
      stiffness: 1,
      label: "bike:front-hub",
    });
    this.rearHubMount = Constraint.create({
      bodyA: this.chassis,
      bodyB: this.rearWheel,
      pointA: { x: -WHEEL_HALFBASE, y: FRAME_TO_HUB_Y },
      pointB: { x: 0, y: 0 },
      length: 0,
      stiffness: 1,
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
    const activeBody = this.mode === "running" ? this.runner : this.chassis;
    return {
      chassis: this.chassis,
      frontWheel: this.frontWheel,
      rearWheel: this.rearWheel,
      runner: this.runner,
      mode: this.mode,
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
    return this.mode;
  }

  get riderX(): number {
    return this.mode === "running" ? this.runner?.position.x ?? this.chassis.position.x : this.chassis.position.x;
  }

  get riderY(): number {
    return this.mode === "running" ? this.runner?.position.y ?? this.chassis.position.y : this.chassis.position.y;
  }

  update(input: InputState, surface: SurfaceDefinition, terrainSlope: number, deltaScale = 1): void {
    this.pendingLanding = null;
    this.previousGrounded = this.grounded;
    this.slope = terrainSlope;
    this.lean = this.mode === "riding" ? input.lean : 0;
    this.sprinting = this.mode === "riding" && input.pedal && input.bikeSprint;

    if (this.mode === "riding") {
      this.updateBikeVelocity(input, surface, terrainSlope, deltaScale);
      this.updateBikeLean(input, deltaScale);
    } else {
      this.updateRunnerVelocity(input, deltaScale);
    }

    Engine.update(this.engine, 1000 / 60 * deltaScale);
    this.updateGrounding();
  }

  hop(power: number): boolean {
    if (this.mode !== "riding" || !this.grounded) return false;
    const jump = 6.6 + Math.max(0, Math.min(1, power)) * 5;
    for (const body of [this.chassis, this.frontWheel, this.rearWheel]) {
      Body.setVelocity(body, { x: body.velocity.x, y: -jump });
    }
    this.grounded = false;
    this.airTime = 0;
    return true;
  }

  jumpRunning(vault = false): boolean {
    if (this.mode !== "running" || !this.runner || !this.grounded) return false;
    Body.setVelocity(this.runner, {
      x: this.runner.velocity.x + (vault ? 0.45 : 0),
      y: vault ? -8.7 : -7.5,
    });
    this.grounded = false;
    return true;
  }

  dismount(): boolean {
    if (this.mode !== "riding") return false;
    this.runner = Bodies.circle(this.chassis.position.x, this.chassis.position.y + 35, 13, {
      density: 0.003,
      friction: 0.04,
      frictionAir: 0.045,
      restitution: 0,
      label: "rider:running",
    });
    Body.setVelocity(this.runner, {
      x: Math.max(-2, this.chassis.velocity.x * 0.72),
      y: Math.min(0, this.chassis.velocity.y),
    });
    Composite.add(this.engine.world, this.runner);
    this.setBikeStored(true);
    this.mode = "running";
    this.sprinting = false;
    this.lean = 0;
    this.grounded = false;
    this.airTime = 0;
    return true;
  }

  mount(courseHeight: number): boolean {
    if (this.mode !== "running" || !this.runner) return false;
    const x = this.runner.position.x;
    const runnerSpeed = this.runner.velocity.x;
    Composite.remove(this.engine.world, this.runner);
    this.runner = null;
    this.mode = "riding";
    this.sprinting = false;
    this.lean = 0;
    this.setBikeStored(false);
    this.placeBike(x, courseHeight);
    const boost = runnerSpeed > 1.2 ? Math.min(1.25, runnerSpeed * 0.18) : 0;
    for (const body of [this.chassis, this.frontWheel, this.rearWheel]) {
      Body.setVelocity(body, { x: Math.max(0, runnerSpeed) + boost, y: 0 });
      Body.setAngularVelocity(body, 0);
    }
    this.grounded = true;
    this.airTime = 0;
    return true;
  }

  resetAt(x: number, courseHeight: number): void {
    if (this.runner) {
      Composite.remove(this.engine.world, this.runner);
      this.runner = null;
    }
    this.mode = "riding";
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
    if (this.mode === "running" && this.runner) {
      Body.setVelocity(this.runner, { x: 0, y: -1.5 });
      return;
    }
    Body.setVelocity(this.chassis, { x: this.chassis.velocity.x * 0.18, y: -2.2 });
    Body.setAngularVelocity(this.chassis, 0.18);
  }

  private makeWheel(x: number, y: number, label: string): MatterBody {
    return Bodies.circle(x, y, WHEEL_RADIUS, {
      density: 0.0018,
      friction: 0.92,
      frictionStatic: 0.98,
      frictionAir: 0.009,
      restitution: 0.08,
      label,
    });
  }

  private updateBikeVelocity(input: InputState, surface: SurfaceDefinition, slope: number, deltaScale: number): void {
    const currentSpeed = this.chassis.velocity.x;
    let velocity = currentSpeed;
    const sprinting = input.bikeSprint && input.pedal;
    const uphill = slope < -0.12;
    if (input.pedal) {
      if (surface.id === "stairs") {
        velocity = Math.max(0, velocity - (uphill ? 0.18 : 0.08) * deltaScale);
      } else {
        const speedPenalty = Math.max(0.18, 1 - Math.max(0, velocity) / surface.pedalLimit);
        velocity += (sprinting ? 0.21 : 0.095) * speedPenalty * deltaScale;
      }
      const angular = Math.min(0.56, Math.abs(velocity) / WHEEL_RADIUS + 0.16);
      Body.setAngularVelocity(this.rearWheel, angular);
    } else {
      const momentumRetention =
        surface.id === "mud"
          ? 0.955 + Math.min(Math.abs(velocity), 8) * 0.004
          : surface.rollingDrag;
      velocity *= Math.pow(momentumRetention, deltaScale);
    }

    if (input.brake) velocity = Math.abs(velocity) < 0.22 ? 0 : velocity - Math.sign(velocity) * 0.27 * deltaScale;
    if (surface.id === "sand" && velocity > 0) velocity -= 0.018 * deltaScale;
    if (surface.id === "stairs" && uphill && velocity > 2.8) velocity -= 0.12 * deltaScale;

    const speedLimit = sprinting ? 13.2 : Math.max(10.2, currentSpeed);
    velocity = Math.max(-2.2, Math.min(speedLimit, velocity));
    Body.setVelocity(this.chassis, { x: velocity, y: this.chassis.velocity.y });
    this.frontWheel.friction = surface.grip;
    this.rearWheel.friction = surface.grip;
    this.frontWheel.frictionStatic = Math.min(1, surface.grip + 0.12);
    this.rearWheel.frictionStatic = Math.min(1, surface.grip + 0.12);
    if (!input.pedal) {
      Body.setAngularVelocity(
        this.rearWheel,
        this.rearWheel.angularVelocity * Math.pow(surface.rollingDrag, deltaScale),
      );
    }
  }

  private updateBikeLean(input: InputState, deltaScale: number): void {
    if (!this.grounded) {
      if (input.lean !== 0) Body.setAngularVelocity(this.chassis, input.lean * 0.018 * deltaScale);
    } else {
      const speed = this.chassis.velocity.x;
      const weightShiftAngle =
        input.lean < 0
          ? speed > 4.5 ? -0.25 : -0.09
          : input.lean > 0 ? 0.18 : 0;
      const targetAngle = Math.max(-0.65, Math.min(0.65, this.slope + weightShiftAngle));
      const pitchRate = Math.max(
        -0.022,
        Math.min(0.022, (targetAngle - this.chassis.angle) * 0.12 * deltaScale),
      );
      Body.setAngularVelocity(this.chassis, pitchRate);
    }
  }

  private updateRunnerVelocity(input: InputState, deltaScale: number): void {
    if (!this.runner) return;
    const forward = input.pedal || input.right;
    const backward = input.left;
    const speedLimit = input.sprint ? 7.3 : 5.1;
    const target = forward ? speedLimit : backward ? -3.2 : 0;
    const acceleration = forward || backward ? 0.31 : 0.18;
    const nextVelocity = this.runner.velocity.x + (target - this.runner.velocity.x) * Math.min(1, acceleration * deltaScale);
    Body.setVelocity(this.runner, {
      x: Math.abs(nextVelocity) < 0.08 && !forward && !backward ? 0 : nextVelocity,
      y: this.runner.velocity.y,
    });
  }

  private updateGrounding(): void {
    if (this.mode === "running" && this.runner) {
      const body = this.runner;
      const ground = this.course.heightAt(body.position.x);
      this.grounded = body.position.y + 13 >= ground - 16 && body.position.y + 13 < ground + 22;
      if (!this.grounded) this.airTime += 1 / 60;
    } else {
      const frontGround = this.wheelOnGround(this.frontWheel);
      const rearGround = this.wheelOnGround(this.rearWheel);
      this.grounded = frontGround || rearGround;
      if (!this.grounded) this.airTime += 1 / 60;
      if (!this.previousGrounded && this.grounded && this.airTime > 0.16) {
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
    const bottom = wheel.position.y + WHEEL_RADIUS;
    return bottom >= ground - 24 && bottom < ground + 38;
  }

  private setBikeStored(stored: boolean): void {
    for (const [body, mask] of [
      [this.chassis, FRAME_MASK],
      [this.frontWheel, WHEEL_MASK],
      [this.rearWheel, WHEEL_MASK],
    ] as const) {
      Body.setStatic(body, stored);
      body.collisionFilter.mask = stored ? 0 : mask;
    }
  }

  private placeBike(x: number, ground: number): void {
    const frontX = x + WHEEL_HALFBASE;
    const rearX = x - WHEEL_HALFBASE;
    Body.setPosition(this.chassis, { x, y: ground - WHEEL_RADIUS - FRAME_TO_HUB_Y });
    Body.setPosition(this.frontWheel, { x: frontX, y: this.course.heightAt(frontX) - WHEEL_RADIUS });
    Body.setPosition(this.rearWheel, { x: rearX, y: this.course.heightAt(rearX) - WHEEL_RADIUS });
    Body.setAngle(this.chassis, 0);
    Body.setAngle(this.frontWheel, 0);
    Body.setAngle(this.rearWheel, 0);
  }
}
