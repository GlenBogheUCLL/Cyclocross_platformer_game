export type BeerTossPhase = "waiting" | "warning" | "thrown" | "puddle" | "done";

export class BeerTossHazard {
  phase: BeerTossPhase = "waiting";
  warningRemaining = 0;
  throwElapsed = 0;
  cupX = 0;
  cupY = 0;
  cupStartX = 0;
  cupStartY = 0;
  landingX = 0;
  landingY = 0;
  puddleRemaining = 0;

  constructor(
    readonly id: string,
    readonly x: number,
  ) {
    if (!id.trim()) throw new RangeError("Beer toss hazard id must not be empty.");
    if (!Number.isFinite(x)) throw new RangeError("Beer toss hazard x must be finite.");
  }
}
