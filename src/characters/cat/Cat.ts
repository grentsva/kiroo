import Phaser from "phaser";
import faceLayout from "../../../face-layout.json";
import { createPetEffects } from "../shared/PetEffects";
import { bindPetGestures } from "../shared/PetGestures";
import type { PetActivity, PetState } from "../shared/PetState";
import { createCatExpression } from "./CatExpression";
import { createCatEyes } from "./CatEyes";
import { createCatSounds } from "./CatSounds";
import { createCatTail } from "./CatTail";

const CAT_HEIGHT = 360;
const JUMP_HEIGHT = 52;
const JUMP_HALF_MS = 290;
const ANGER_DURATION_MS = 3000;

export function createCat(
  scene: Phaser.Scene,
  x: number,
  y: number,
  pet: Pick<PetState, "emotion">,
  onTap: () => void,
) {
  const shadow = scene.add.graphics().setPosition(x, y - 8);
  shadow.fillStyle(0x693e40, 0.018);
  for (let layer = 0; layer < 16; layer++) {
    shadow.fillEllipse(0, 0, 320 - layer * 10, 76 - layer * 3);
  }

  const { originX, originY } = faceLayout.canvas;
  const body = scene.add.image(0, 0, "cat").setDisplayOrigin(originX, originY);
  const scale = CAT_HEIGHT / body.height;
  const { tail, update: updateTail } = createCatTail(scene, body);
  const parts = [body, tail];
  const local = new Phaser.Math.Vector2();
  for (const part of parts) {
    part.setInteractive({
      pixelPerfect: true,
      alphaTolerance: 32,
      useHandCursor: true,
    });
  }
  const cat = scene.add
    .container(x, y, [tail, body])
    .setScale(scale)
    .setDepth(1);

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
  let angerRemaining = 0;
  const sounds = createCatSounds(scene);
  const gestures = bindPetGestures(scene, parts, () => {
    if (!startJump()) return;
    sounds.meow();
    onTap();
  });
  function activity(): PetActivity {
    if (gestures.pettingVisual) return "petting";
    return jump ? "jumping" : "idle";
  }

  const eyes = createCatEyes(scene, cat);
  const updateExpression = createCatExpression(cat);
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
    angerRemaining = gestures.petting ? 0 : Math.max(0, angerRemaining - delta);
    const angry = angerRemaining > 0 && current !== "petting";
    const eyeShape = updateExpression(
      pet.emotion,
      current,
      eyes.watching,
      angry,
    );
    eyes.update(time, delta, eyeShape);
    updateTail(delta, current, eyes.watching, angry);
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
    containsPoint(worldX: number, worldY: number) {
      for (const part of parts) {
        const input = part.input;
        if (!input) continue;
        part.getLocalPoint(worldX, worldY, local);
        if (
          local.x >= 0 &&
          local.x < part.width &&
          local.y >= 0 &&
          local.y < part.height &&
          input.hitAreaCallback(input.hitArea, local.x, local.y, part)
        )
          return true;
      }
      return false;
    },
    anger() {
      angerRemaining = ANGER_DURATION_MS;
      sounds.angryMeow();
    },
    react: startJump,
    get petting() {
      return gestures.petting;
    },
    lookAt: eyes.lookAt,
    clearLookTarget: eyes.clearLookTarget,
  };
}
