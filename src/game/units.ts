const PIXELS_PER_METER = 45;
const SIMULATION_STEPS_PER_SECOND = 60;
const KMH_PER_METER_PER_SECOND = 3.6;

export function gameSpeedToKmh(speed: number): number {
  return (speed * SIMULATION_STEPS_PER_SECOND * KMH_PER_METER_PER_SECOND) / PIXELS_PER_METER;
}

export function kmhToGameSpeed(speedKmh: number): number {
  return (speedKmh * PIXELS_PER_METER) / (SIMULATION_STEPS_PER_SECOND * KMH_PER_METER_PER_SECOND);
}
