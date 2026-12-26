import timing from "../../items/spray/timing.json" with { type: "json" };

export type AngerStage = "angry" | "furious" | "sulking";

const ANGRY_MS = 2000;
const FURIOUS_MS = 3000;
const SULKING_MS = 6000;
const PETTING_SPEED = 3;
const SERIES_MS = timing.COOLDOWN_MS + timing.INTERVAL_MS;

const furiousStart = ANGRY_MS + FURIOUS_MS;
const sulkingStart = furiousStart + SULKING_MS;

export class CatAnger {
  private remaining = 0;
  private lastHitStage: AngerStage | undefined;

  get stage(): AngerStage | undefined {
    if (this.remaining > furiousStart) return "sulking";
    if (this.remaining > ANGRY_MS) return "furious";
    if (this.remaining > 0) return "angry";
    return undefined;
  }

  hit(continuous: boolean): AngerStage | undefined {
    const current = this.stage;
    const previous = continuous ? (this.lastHitStage ?? current) : current;
    this.remaining =
      previous === "sulking" || previous === "furious"
        ? sulkingStart
        : previous === "angry"
          ? furiousStart
          : ANGRY_MS;
    this.lastHitStage = this.stage === "sulking" ? undefined : this.stage;
    return current === "sulking" ? undefined : this.stage;
  }

  update(delta: number, petting: boolean) {
    // До конца обиды время идёт с обычной скоростью, даже в длинном кадре.
    const sulkingTime = Math.min(
      delta,
      Math.max(0, this.remaining - furiousStart),
    );
    const rest = delta - sulkingTime;
    this.remaining -= sulkingTime + rest * (petting ? PETTING_SPEED : 1);

    // Отрицательный остаток измеряет паузу после Angry до следующей порции воды.
    const start = this.lastHitStage === "furious" ? furiousStart : ANGRY_MS;
    if (petting || start - this.remaining > SERIES_MS) {
      this.lastHitStage = undefined;
    }
    if (!this.lastHitStage) this.remaining = Math.max(0, this.remaining);
  }
}
