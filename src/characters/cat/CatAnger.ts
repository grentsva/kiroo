import timing from "../../items/spray/timing.json" with { type: "json" };

export type AngerStage = "angry" | "furious" | "sulking";

const GRUMBLE_COOLDOWN_MS = 2000;
const ANGRY_MS = 2000;
const FURIOUS_MS = 3000;
const SULKING_MS = 6000;
const PETTING_SPEED = 3;
const SERIES_MS = timing.COOLDOWN_MS + timing.INTERVAL_MS;

const furiousStart = ANGRY_MS + FURIOUS_MS;
const sulkingStart = furiousStart + SULKING_MS;

export class CatAnger {
  private grumbleCooldown = 0;
  private remaining = 0;
  private series?: { stage: AngerStage; remaining: number };

  get sulking() {
    return this.remaining > furiousStart;
  }

  get stage(): AngerStage | undefined {
    if (this.sulking) return "sulking";
    if (this.remaining > ANGRY_MS) return "furious";
    if (this.remaining > 0) return "angry";
    return undefined;
  }

  tryGrumble() {
    if (!this.sulking || this.grumbleCooldown > 0) return false;
    this.grumbleCooldown = GRUMBLE_COOLDOWN_MS;
    return true;
  }
  endSeries() {
    this.series = undefined;
  }
  hit(continuous: boolean, canEscalate = true): AngerStage | undefined {
    const current = this.stage;
    if (!canEscalate) {
      // Вода поддерживает текущую реакцию, но не сдвигает окно серии.
      if (continuous && this.series && current === this.series.stage) {
        this.remaining = current === "angry" ? ANGRY_MS : furiousStart;
      }
      return undefined;
    }

    const previous = continuous ? (this.series?.stage ?? current) : current;
    if (!previous) this.remaining = ANGRY_MS;
    else if (previous === "angry") this.remaining = furiousStart;
    else this.remaining = sulkingStart;

    const stage = this.stage;
    this.series =
      stage && stage !== "sulking"
        ? { stage, remaining: SERIES_MS }
        : undefined;
    return current === "sulking" ? undefined : stage;
  }

  update(delta: number, petting: boolean) {
    if (!Number.isFinite(delta) || delta <= 0) return;
    this.grumbleCooldown = Math.max(0, this.grumbleCooldown - delta);
    // До конца обиды время идёт с обычной скоростью, даже в длинном кадре.
    const sulkingTime = Math.min(
      delta,
      Math.max(0, this.remaining - furiousStart),
    );
    const rest = delta - sulkingTime;
    this.remaining = Math.max(
      0,
      this.remaining - sulkingTime - rest * (petting ? PETTING_SPEED : 1),
    );

    if (!this.series) return;
    if (petting || delta > this.series.remaining) this.endSeries();
    else this.series.remaining -= delta;
  }
}
