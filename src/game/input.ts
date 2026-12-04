import type { InputState } from "./types";

export class InputController {
  private readonly held = new Set<string>();
  private readonly touchHeld = new Set<string>();
  private hopPressed = false;
  private hopReleased = false;
  private dismountPressed = false;

  constructor() {
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.clear);
    document.addEventListener("visibilitychange", this.onVisibilityChange);
    document.querySelectorAll<HTMLButtonElement>("[data-control]").forEach((button) => {
      const action = button.dataset.control;
      if (!action) return;
      button.addEventListener("pointerdown", (event) => {
        event.preventDefault();
        button.setPointerCapture(event.pointerId);
        this.pressTouch(action);
      });
      const release = (event: PointerEvent) => {
        event.preventDefault();
        this.releaseTouch(action);
      };
      button.addEventListener("pointerup", release);
      button.addEventListener("pointercancel", release);
      button.addEventListener("lostpointercapture", release);
    });
  }

  read(): InputState {
    const active = (key: string) => this.held.has(key);
    const pressed = (key: string) => active(key) || this.touchHeld.has(key);
    const result: InputState = {
      pedal: pressed("pedal") || active("ArrowUp") || active("KeyW"),
      brake: pressed("brake") || active("ArrowDown") || active("KeyS"),
      hopHeld: pressed("hop") || active("Space"),
      hopPressed: this.hopPressed,
      hopReleased: this.hopReleased,
      dismountPressed: this.dismountPressed,
      sprint: this.touchHeld.has("pedal") || pressed("sprint") || active("ShiftLeft") || active("ShiftRight"),
      bikeSprint: active("ShiftLeft") || active("ShiftRight"),
      lean:
        Number(active("KeyD") || active("ArrowRight") || this.touchHeld.has("lean-right")) -
        Number(active("KeyA") || active("ArrowLeft") || this.touchHeld.has("lean-left")),
      left: active("KeyA") || active("ArrowLeft") || this.touchHeld.has("lean-left"),
      right: active("KeyD") || active("ArrowRight") || this.touchHeld.has("lean-right"),
    };
    this.hopPressed = false;
    this.hopReleased = false;
    this.dismountPressed = false;
    return result;
  }

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (event.code === "Escape") {
      window.dispatchEvent(new CustomEvent("mudline:pause"));
      return;
    }
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(event.code)) event.preventDefault();
    if (event.repeat) return;
    this.held.add(event.code);
    if (event.code === "Space") this.hopPressed = true;
    if (event.code === "KeyE") this.dismountPressed = true;
  };

  private readonly onKeyUp = (event: KeyboardEvent): void => {
    if (event.code === "Space") this.hopReleased = true;
    this.held.delete(event.code);
  };

  private readonly clear = (): void => {
    this.held.clear();
    this.touchHeld.clear();
  };

  private readonly onVisibilityChange = (): void => {
    if (document.hidden) {
      this.clear();
      window.dispatchEvent(new CustomEvent("mudline:pause"));
    }
  };

  private pressTouch(action: string): void {
    if (action === "dismount") {
      this.dismountPressed = true;
      return;
    }
    if (!this.touchHeld.has(action) && action === "hop") this.hopPressed = true;
    this.touchHeld.add(action);
  }

  private releaseTouch(action: string): void {
    if (action === "hop" && this.touchHeld.has(action)) this.hopReleased = true;
    this.touchHeld.delete(action);
  }
}
