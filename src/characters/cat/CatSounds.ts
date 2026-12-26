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
  const angryMeow = createOneShot(scene, ["meow-angry"], ANGRY_MEOW_VOLUME);
  const purr = createLoop(
    scene,
    "purr",
    PURR_VOLUME,
    PURR_FADE_IN_MS,
    PURR_FADE_OUT_MS,
  );
  return {
    meow: meow.play,
    angryMeow: angryMeow.play,
    update(petting: boolean, delta: number) {
      purr.update(petting ? 1 : 0, delta);
    },
    destroy() {
      meow.destroy();
      angryMeow.destroy();
      purr.destroy();
    },
  };
}
