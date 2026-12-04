import { PHYSICS_CONFIG } from "../config/physicsConfig";

export function gameSpeedToKmh(speed: number): number {
  return (
    (speed *
      PHYSICS_CONFIG.world.simulationStepsPerSecond *
      PHYSICS_CONFIG.world.kilometersPerHourPerMeterPerSecond) /
    PHYSICS_CONFIG.world.pixelsPerMeter
  );
}

export function kmhToGameSpeed(speedKmh: number): number {
  return (
    (speedKmh * PHYSICS_CONFIG.world.pixelsPerMeter) /
    (PHYSICS_CONFIG.world.simulationStepsPerSecond *
      PHYSICS_CONFIG.world.kilometersPerHourPerMeterPerSecond)
  );
}
