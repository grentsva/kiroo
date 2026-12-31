import Phaser from "phaser";
import faceLayout from "../../../face-layout.json";
import { createPetEffects } from "../shared/PetEffects";
import { bindPetGestures } from "../shared/PetGestures";
import type { GazeTarget, PetActivity, PetState } from "../shared/PetState";
import type { CatAnger } from "./CatAnger";
import { createCatExpression } from "./CatExpression";
import { createCatEyes } from "./CatEyes";
import { createCatSounds } from "./CatSounds";
import { createCatTail } from "./CatTail";
import { feedingPose, type FeedingPose } from "./feeding";
import { MAX_SATIETY } from "../shared/PetState";

const CAT_HEIGHT = 360;
const MOUTH = faceLayout.assets["cat-mouth-eating"];
const MOUTH_X = MOUTH.width / 2 - MOUTH.displayOriginX;
const MOUTH_Y = MOUTH.height / 2 - MOUTH.displayOriginY;
const FEED_RADIUS = 160;
const JUMP_HEIGHT = 52;
const JUMP_HALF_MS = 290;

export function createCat(
  scene: Phaser.Scene,
  x: number,
  y: number,
  pet: Pick<PetState, "emotion" | "satiety">,
  anger: CatAnger,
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
  let food: GazeTarget | undefined;
  let feeding:
    | {
        accepted: boolean;
        elapsed: number;
        stage?: FeedingPose["stage"];
        onStage: (stage: FeedingPose["stage"]) => void;
      }
    | undefined;
  let wasPetting = false;
  const sounds = createCatSounds(scene);
  const gestures = bindPetGestures(scene, parts, () => {
    if (!startJump()) return;
    sounds.meow();
    onTap();
  });
  function activity(): PetActivity {
    if (!anger.sulking && gestures.pettingVisual) return "petting";
    return jump ? "jumping" : "idle";
  }

  const eyes = createCatEyes(scene, cat);
  const updateExpression = createCatExpression(cat);
  const effects = createPetEffects(scene, x, y - CAT_HEIGHT);

  function grumble() {
    if (anger.tryGrumble()) sounds.meow("sulking");
  }

  function startJump() {
    if (feeding || food) return false;
    if (anger.sulking) {
      grumble();
      return false;
    }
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

  // Сначала учитываем прошедшее время, затем попадания и реакции игрушек в UPDATE.
  function updateAnger(time: number, delta: number) {
    gestures.update(time);
    anger.update(delta, gestures.petting);
    if (anger.sulking && gestures.petting && !wasPetting) grumble();
    wasPetting = gestures.petting;
  }

  function nearMouth(worldX: number, worldY: number) {
    cat.getWorldTransformMatrix().applyInverse(worldX, worldY, local);
    return Math.hypot(local.x - MOUTH_X, local.y - MOUTH_Y) <= FEED_RADIUS;
  }
  function watchFood(target?: GazeTarget) {
    if (food) eyes.clearLookTarget(food);
    food = target;
    if (food) eyes.lookAt(food);
  }
  function updatePose(time: number, delta: number) {
    const pose = feeding && feedingPose(feeding.accepted, feeding.elapsed);
    if (feeding) {
      if (pose) {
        if (feeding.stage !== pose.stage) {
          feeding.stage = pose.stage;
          feeding.onStage(pose.stage);
        }
        feeding.elapsed += delta;
      } else feeding = undefined;
    }
    cat.x = x + (pose?.sway ?? 0);
    const expecting =
      !!food && pet.satiety < MAX_SATIETY && nearMouth(food.x, food.y);
    const current = activity();
    const angry = current === "petting" ? undefined : anger.stage;
    const base =
      angry === "furious" || angry === "sulking"
        ? "cat-base-ears-lowered"
        : "cat";
    if (body.texture.key !== base) {
      const layout =
        base === "cat" ? faceLayout.canvas : faceLayout.assets[base];
      body.setTexture(base);
      if ("originX" in layout)
        body.setDisplayOrigin(layout.originX, layout.originY);
      else body.setDisplayOrigin(layout.displayOriginX, layout.displayOriginY);
    }
    const eyeShape = updateExpression(
      pet.emotion,
      current,
      eyes.watching && !food,
      angry,
      pose,
      expecting,
    );
    eyes.update(time, delta, eyeShape, !!food);
    updateTail(delta, current, eyes.watching, angry);
    effects.update(time, current === "petting");
    sounds.update(current === "petting", delta);
  }

  scene.events.on(Phaser.Scenes.Events.PRE_UPDATE, updateAnger);
  scene.events.on(Phaser.Scenes.Events.POST_UPDATE, updatePose);
  cat.once("destroy", () => {
    scene.events.off(Phaser.Scenes.Events.PRE_UPDATE, updateAnger);
    scene.events.off(Phaser.Scenes.Events.POST_UPDATE, updatePose);
    scene.tweens.killTweensOf(cat);
    anger.endSeries();
    gestures.destroy();
    eyes.destroy();
    effects.destroy();
    sounds.destroy();
    shadow.destroy();
  });
  return {
    nearMouth,
    watchFood,
    get feeding() {
      return !!feeding;
    },
    get busy() {
      return (
        gestures.pressed ||
        !!feeding ||
        !!food ||
        !!anger.stage ||
        activity() !== "idle"
      );
    },
    feed(accepted: boolean, onStage: (stage: FeedingPose["stage"]) => void) {
      gestures.cancelPress();
      watchFood();
      feeding = { accepted, elapsed: 0, onStage };
      return cat.getWorldTransformMatrix().transformPoint(MOUTH_X, MOUTH_Y);
    },
    cancelFeeding() {
      watchFood();
      feeding = undefined;
      cat.x = x;
    },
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
    anger(continuous: boolean, canEscalate: boolean) {
      if (activity() === "petting") return;
      const sound = anger.hit(continuous, canEscalate);
      if (sound === "sulking") grumble();
      else if (sound) sounds.meow(sound);
    },
    react: startJump,
    cancelPress: gestures.cancelPress,
    get petting() {
      return !anger.sulking && gestures.petting;
    },
    get sulking() {
      return anger.sulking;
    },
    lookAt(target: GazeTarget) {
      if (anger.sulking) grumble();
      eyes.lookAt(target);
    },
    clearLookTarget: eyes.clearLookTarget,
  };
}
