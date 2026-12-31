import Phaser from "phaser";
import type { PetState } from "../../characters/shared/PetState";
import type { Food } from "./food";
import type { createCat } from "../../characters/cat/Cat";
import { BITE_MS } from "../../characters/cat/feeding";
import type { createTrashBin } from "./TrashBin";
import type { createKitchenSounds } from "./KitchenSounds";
import { CARRY_DEPTH } from "../../ui/CatalogRow";

const TABLE_WIDTH = 370;
const FOOD_SIZE = 88;
const FOOD_DEPTH = 3;
const RETURN_MS = 220;
const DROP_MS = 300;

export function createFeedingTable(
  scene: Phaser.Scene,
  x: number,
  top: number,
  pet: PetState,
  cat: ReturnType<typeof createCat>,
  bin: ReturnType<typeof createTrashBin>,
  sounds: ReturnType<typeof createKitchenSounds>,
) {
  const table = scene.add
    .image(x, top, "table")
    .setOrigin(0.5, 0)
    .setDepth(2)
    .setVisible(false);
  table.setScale(TABLE_WIDTH / table.width);
  const y = top + 25;
  let current: { food: Food; view: Phaser.GameObjects.Image } | undefined;
  let departing:
    { view: Phaser.GameObjects.Image; discarded: boolean } | undefined;
  let drag:
    { pointer: Phaser.Input.Pointer; dx: number; dy: number } | undefined;

  function select(food: Food, pointer?: Phaser.Input.Pointer) {
    if (!pointer && current?.food !== food) sounds.play("food-select");
    const view = current?.food === food ? current.view : serve(food);
    if (pointer) {
      view.setPosition(pointer.worldX, pointer.worldY);
      grab(view, pointer);
      bin.follow(view.x, view.y);
    }
  }
  function serve(food: Food) {
    if (!table.visible) {
      table.setVisible(true).setAlpha(0);
      scene.tweens.add({
        targets: table,
        alpha: 1,
        duration: 220,
        ease: "Sine.Out",
      });
    }
    if (current) {
      scene.tweens.killTweensOf(current.view);
      current.view.destroy();
    }
    const view = scene.add
      .image(x, y, food.id)
      .setDepth(FOOD_DEPTH)
      .setAlpha(0);
    view
      .setScale(FOOD_SIZE / Math.max(view.width, view.height))
      .setInteractive({ useHandCursor: true });
    current = { food, view };
    scene.tweens.add({ targets: view, alpha: 1, duration: 180 });
    view.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
      if (drag || departing || cat.feeding || !pointer.leftButtonDown()) return;
      grab(view, pointer);
    });
    return view;
  }
  function grab(view: Phaser.GameObjects.Image, pointer: Phaser.Input.Pointer) {
    cat.watchFood(view);
    scene.tweens.killTweensOf(view);
    view.setAlpha(1).setDepth(CARRY_DEPTH);
    drag = {
      pointer,
      dx: view.x - pointer.worldX,
      dy: view.y - pointer.worldY,
    };
  }
  function move(pointer: Phaser.Input.Pointer) {
    if (drag?.pointer !== pointer) return;
    if (!pointer.leftButtonDown()) {
      cancel();
      return;
    }
    position(pointer);
  }
  function position(pointer: Phaser.Input.Pointer) {
    if (!drag || !current) return;
    current.view.setPosition(
      pointer.worldX + drag.dx,
      pointer.worldY + drag.dy,
    );
    bin.follow(current.view.x, current.view.y);
  }
  function finish() {
    if (!departing) return;
    departing.view.destroy();
    if (departing.discarded) {
      cat.watchFood();
      bin.close();
    }
    departing = undefined;
  }
  function stopAnimation() {
    if (!departing) return;
    scene.tweens.killTweensOf(departing.view);
    finish();
  }
  function cancel() {
    if (departing?.discarded) stopAnimation();
    if (!drag || !current) return;
    bin.close();
    cat.watchFood();
    current.view.setDepth(FOOD_DEPTH);
    drag = undefined;
    scene.tweens.add({
      targets: current.view,
      x,
      y,
      duration: RETURN_MS,
      ease: "Sine.Out",
    });
  }
  function outside(pointer: Phaser.Input.Pointer) {
    if (drag?.pointer === pointer) cancel();
  }
  function release(pointer: Phaser.Input.Pointer) {
    if (!current || drag?.pointer !== pointer) return;
    position(pointer);
    const { food, view } = current;
    if (pointer.wasCanceled || departing) {
      cancel();
      return;
    }
    const drop = bin.dropTarget(view.x, view.y);
    view.setDepth(FOOD_DEPTH);
    let target = drop;
    if (target) {
      sounds.play("trash-drop");
    } else {
      bin.close();
      if (cat.feeding || !cat.nearMouth(view.x, view.y)) {
        cancel();
        return;
      }
      const accepted = pet.addSatiety(food.satiety);
      target = cat.feed(accepted, sounds.startFeeding());
      if (!accepted) {
        cancel();
        return;
      }
    }
    drag = undefined;
    current = undefined;
    departing = { view: view.disableInteractive(), discarded: !!drop };
    scene.tweens.add({
      targets: view,
      x: target.x,
      y: target.y,
      scale: 0,
      alpha: 0,
      duration: drop ? DROP_MS : BITE_MS,
      ease: "Sine.In",
      onComplete: finish,
    });
  }
  function preventTap() {
    // Событие сцены приходит после pointerdown на еде или котике вторым пальцем.
    if (drag || departing || cat.feeding) cat.cancelPress();
  }
  scene.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_START, () => {
    cancel();
    cat.cancelFeeding();
    stopAnimation();
  });
  scene.input.on("pointerdown", preventTap);
  scene.input.on("pointermove", move);
  scene.input.on("pointerup", release);
  scene.input.on("pointerupoutside", outside);
  scene.game.events.on(Phaser.Core.Events.BLUR, cancel);
  scene.game.events.on(Phaser.Core.Events.HIDDEN, cancel);
  table.once("destroy", () => {
    scene.input.off("pointerdown", preventTap);
    scene.input.off("pointermove", move);
    scene.input.off("pointerup", release);
    scene.input.off("pointerupoutside", outside);
    scene.game.events.off(Phaser.Core.Events.BLUR, cancel);
    scene.game.events.off(Phaser.Core.Events.HIDDEN, cancel);
  });
  return {
    select,
    cancel,
    get busy() {
      return (
        !!drag ||
        !!departing ||
        scene.tweens.isTweening(table) ||
        (!!current && scene.tweens.isTweening(current.view))
      );
    },
  };
}
