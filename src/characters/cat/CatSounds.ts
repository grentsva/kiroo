import type { AngerStage } from "./CatAnger";
import type Phaser from "phaser";
import { createLoop, createOneShot } from "../../audio/effects";

export const MEOW_KEYS = ["meow-01", "meow-02", "meow-03"];
const MEOW_VOLUME = 0.45;
const ANGRY_MEOW_VOLUME = 0.4;
const PURR_VOLUME = 0.35;
const PURR_FADE_IN_MS = 300;
const PURR_FADE_OUT_MS = 500;

export function createCatSounds(scene: Phaser.Scene) {
  const meow = createOneShot(scene, MEOW_KEYS, MEOW_VOLUME);
  const reactions = {
    angry: createOneShot(scene, ["meow-angry"], ANGRY_MEOW_VOLUME),
    furious: createOneShot(scene, ["meow-furious"], ANGRY_MEOW_VOLUME),
    sulking: createOneShot(scene, ["meow-sulking"], ANGRY_MEOW_VOLUME),
  };
  let active = meow;
  const purr = createLoop(
    scene,
    "purr",
    PURR_VOLUME,
    PURR_FADE_IN_MS,
    PURR_FADE_OUT_MS,
  );
  return {
    meow(stage?: AngerStage) {
      active.stop();
      active = stage ? reactions[stage] : meow;
      active.play();
    },
    update(petting: boolean, delta: number) {
      if (petting && active !== meow) {
        active.stop();
        active = meow;
      }
      purr.update(petting ? 1 : 0, delta);
    },
    destroy() {
      meow.destroy();
      for (const clip of Object.values(reactions)) clip.destroy();
      purr.destroy();
    },
  };
}
