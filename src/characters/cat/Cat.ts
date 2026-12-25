import Phaser from "phaser";
import { createPetEffects } from "../shared/PetEffects";
import { bindPetGestures } from "../shared/PetGestures";
import type { PetActivity, PetMouthState } from "../shared/PetState";
import { createCatEyes } from "./CatEyes";
import { createCatSounds } from "./CatSounds";
import { createCatTail } from "./CatTail";

const CAT_HEIGHT = 360;
const JUMP_HEIGHT = 52;
const JUMP_HALF_MS = 290;

export function createCat(scene: Phaser.Scene, x: number, y: number) {
  const shadow = scene.add.graphics().setPosition(x, y - 8);
  shadow.fillStyle(0x693e40, 0.018);
  for (let layer = 0; layer < 16; layer++) {
    shadow.fillEllipse(0, 0, 320 - layer * 10, 76 - layer * 3);
  }

  const body = scene.add.image(0, 0, "cat").setDisplayOrigin(683, 1144);
  const scale = CAT_HEIGHT / body.height;
  const { tail, update: updateTail } = createCatTail(scene, body);
  const parts = [body, tail];
  for (const part of parts) {
    part.setInteractive({
      pixelPerfect: true,
      alphaTolerance: 32,
      useHandCursor: true,
    });
  }
  const cat = scene.add.container(x, y, [tail, body]).setScale(scale);

  // Дыхание меняет только высоту относительно лап, прыжок — только координату Y.
  scene.tweens.add({
    targets: cat,
    scaleY: scale * 1.012,
    duration: 1700,
    ease: "Sine.InOut",
    yoyo: true,
    repeat: -1,
  });

  // Поглаживание имеет приоритет, но уже начатый прыжок завершается сам.
  let jump: Phaser.Tweens.Tween | undefined;
  const sounds = createCatSounds(scene);
  const gestures = bindPetGestures(scene, parts, () => {
    if (startJump()) sounds.meow();
  });
  function activity(): PetActivity {
    if (gestures.petting) return "petting";
    return jump ? "jumping" : "idle";
  }

  const eyes = createCatEyes(scene, cat, body);

  // Кадр моргания захватывает верхнюю губу, поэтому рот рисуем поверх него.
  const mouth = scene.add
    .image(0, 0, "cat-mouth-closed")
    .setDisplayOrigin(body.displayOriginX + 1, body.displayOriginY + 2)
    .setCrop(607, 531, 160, 110)
    .setVisible(false);
  cat.add(mouth);
  const effects = createPetEffects(scene, x, y - CAT_HEIGHT);

  function startJump() {
    if (!cat.active || activity() !== "idle") return false;
    jump = scene.tweens.add({
      targets: cat,
      y: y - JUMP_HEIGHT,
      duration: JUMP_HALF_MS,
      ease: "Sine.InOut",
      yoyo: true,
      onComplete: () => {
        jump = undefined;
      },
    });
    return true;
  }

  function updatePose(time: number, delta: number) {
    gestures.update(time);
    const current = activity();
    const mouthState: PetMouthState = current === "petting" ? "closed" : "open";
    mouth.setVisible(mouthState === "closed");
    eyes.update(time, delta, current === "petting");
    updateTail(delta, current, eyes.watching);
    effects.update(time, current === "petting");
    sounds.update(current === "petting", delta);
  }

  scene.events.on(Phaser.Scenes.Events.POST_UPDATE, updatePose);
  cat.once("destroy", () => {
    scene.events.off(Phaser.Scenes.Events.POST_UPDATE, updatePose);
    scene.tweens.killTweensOf(cat);
    gestures.destroy();
    eyes.destroy();
    effects.destroy();
    sounds.destroy();
    shadow.destroy();
  });
  return {
    react() {
      startJump();
    },
    lookAt: eyes.lookAt,
    clearLookTarget: eyes.clearLookTarget,
  };
}
