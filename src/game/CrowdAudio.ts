export class CrowdAudio {
  private context: AudioContext | null = null;

  playBeerHitCheer(): void {
    if (typeof AudioContext === "undefined") return;
    const context = this.context ?? new AudioContext();
    this.context = context;
    if (context.state === "suspended") {
      void context.resume().catch((error: unknown) => {
        console.error("Crowd cheer audio could not resume.", error);
      });
    }

    const now = context.currentTime;
    const master = context.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.exponentialRampToValueAtTime(0.12, now + 0.06);
    master.gain.exponentialRampToValueAtTime(0.0001, now + 0.8);
    master.connect(context.destination);

    for (const [index, frequency] of [392, 494, 587, 740, 523].entries()) {
      const oscillator = context.createOscillator();
      const voice = context.createGain();
      const start = now + index * 0.045;
      oscillator.type = "triangle";
      oscillator.frequency.setValueAtTime(frequency * 0.82, start);
      oscillator.frequency.exponentialRampToValueAtTime(frequency, start + 0.12);
      voice.gain.setValueAtTime(0.0001, start);
      voice.gain.exponentialRampToValueAtTime(0.32, start + 0.06);
      voice.gain.exponentialRampToValueAtTime(0.0001, start + 0.72);
      oscillator.connect(voice);
      voice.connect(master);
      oscillator.start(start);
      oscillator.stop(start + 0.75);
    }
  }
}
