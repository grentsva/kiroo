export const BITE_MS = 250;
const CHEW_MS = 600;
const CHEWS = 3;
const LICK_MS = 650;
const SMILE_MS = 600;
const REFUSE_MS = 800;
const CHEW_OFFSET = 3;
const SWAY = 8;

export type FeedingPose = {
  stage: "bite" | "chew" | "lick" | "happy" | "refuse";
  mouth: "eating" | "closed" | "chewing" | "licking";
  mouthY: number;
  sway: number;
};

export function feedingPose(
  accepted: boolean,
  elapsed: number,
): FeedingPose | undefined {
  if (!accepted) {
    if (elapsed >= REFUSE_MS) return;
    const t = (Math.PI * elapsed) / REFUSE_MS;
    return {
      stage: "refuse",
      mouth: "closed",
      mouthY: 0,
      sway: SWAY * Math.sin(4 * t) * Math.sin(t),
    };
  }
  if (elapsed < BITE_MS)
    return { stage: "bite", mouth: "eating", mouthY: 0, sway: 0 };
  const chew = elapsed - BITE_MS;
  if (chew < CHEW_MS * CHEWS) {
    const phase = (chew % CHEW_MS) / CHEW_MS;
    return {
      stage: "chew",
      mouth: phase < 0.5 ? "closed" : "chewing",
      mouthY: CHEW_OFFSET * Math.sin(2 * Math.PI * phase),
      sway: 0,
    };
  }
  const finish = chew - CHEW_MS * CHEWS;
  if (finish < LICK_MS + SMILE_MS)
    return {
      stage: finish < LICK_MS ? "lick" : "happy",
      mouth: finish < LICK_MS ? "licking" : "closed",
      mouthY: 0,
      sway: 0,
    };
}
