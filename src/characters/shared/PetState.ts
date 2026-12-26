export type PetActivity = "idle" | "jumping" | "petting";
export type PetEyeState = "open" | "bored" | "closed" | "angry";
export type PetMouthState = "open" | "bored" | "closed" | "angry";

export type GazeTarget = { readonly x: number; readonly y: number };

const MIN_MOOD = 0;
const MAX_MOOD = 100;
const INITIAL_MOOD = 33;
const HAPPY_THRESHOLD = 80;
const CONTENT_THRESHOLD = 40;
const PETTING_INTERVAL_MS = 1000;
const DECAY_INTERVAL_MS = 60_000;
const PETTING_GAIN = 2;
const DECAY_LOSS = 1;
const TAP_GAIN = 2;
const BALL_GAIN = 4;
const MOUSE_GAIN = 6;

export class PetState {
  private value = INITIAL_MOOD;
  private activeMs = 0;
  private pettingMs = 0;

  get mood() {
    return this.value;
  }

  get emotion() {
    if (this.mood >= HAPPY_THRESHOLD) return "happy";
    if (this.mood >= CONTENT_THRESHOLD) return "content";
    return "bored";
  }

  private changeMood(amount: number) {
    this.value = Math.max(MIN_MOOD, Math.min(MAX_MOOD, this.value + amount));
  }

  update(delta: number, petting: boolean) {
    if (!Number.isFinite(delta) || delta <= 0) return;
    this.activeMs += delta;
    if (petting) this.pettingMs += delta;

    const loss = Math.floor(this.activeMs / DECAY_INTERVAL_MS) * DECAY_LOSS;
    const gain =
      Math.floor(this.pettingMs / PETTING_INTERVAL_MS) * PETTING_GAIN;
    this.activeMs %= DECAY_INTERVAL_MS;
    this.pettingMs %= PETTING_INTERVAL_MS;
    this.changeMood(gain - loss);
  }

  onTap() {
    this.changeMood(TAP_GAIN);
  }

  onBallReaction() {
    this.changeMood(BALL_GAIN);
  }

  onMouseFinish() {
    this.changeMood(MOUSE_GAIN);
  }
}
