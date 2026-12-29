export type PetActivity = "idle" | "jumping" | "petting";
export type PetEyeState = "open" | "bored" | "closed";

export type GazeTarget = { readonly x: number; readonly y: number };

const INITIAL_SATIETY = 60;
const MIN_SATIETY = 30;
export const MAX_SATIETY = 100;
const SATIETY_DECAY_LOSS = 1;
const MIN_MOOD = 0;
export const MAX_MOOD = 100;
const INITIAL_MOOD = 33;
const HAPPY_THRESHOLD = 80;
const CONTENT_THRESHOLD = 40;
const PETTING_INTERVAL_MS = 1000;
const DECAY_INTERVAL_MS = 60_000;
const PETTING_GAIN = 2;
const MOOD_DECAY_LOSS = 1;
const TAP_GAIN = 2;
const BALL_GAIN = 4;
const MOUSE_GAIN = 6;

export class PetState {
  private satietyValue = INITIAL_SATIETY;
  private value = INITIAL_MOOD;
  private activeMs = 0;
  private pettingMs = 0;

  get satiety() {
    return this.satietyValue;
  }
  addSatiety(amount: number) {
    if (!Number.isFinite(amount) || amount <= 0 || this.satiety === MAX_SATIETY)
      return false;
    this.satietyValue = Math.min(MAX_SATIETY, this.satietyValue + amount);
    return true;
  }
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

    const intervals = Math.floor(this.activeMs / DECAY_INTERVAL_MS);
    const gain =
      Math.floor(this.pettingMs / PETTING_INTERVAL_MS) * PETTING_GAIN;
    this.activeMs %= DECAY_INTERVAL_MS;
    this.pettingMs %= PETTING_INTERVAL_MS;
    this.changeMood(gain - intervals * MOOD_DECAY_LOSS);
    this.satietyValue = Math.max(
      MIN_SATIETY,
      this.satietyValue - intervals * SATIETY_DECAY_LOSS,
    );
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
