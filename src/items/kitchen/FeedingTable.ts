import Phaser from "phaser";
import type { PetState } from "../../characters/shared/PetState";
import type { Food } from "./food";

const TABLE_WIDTH = 370;
const FOOD_SIZE = 88;
const RETURN_MS = 220;

export function createFeedingTable(
  scene: Phaser.Scene,
  x: number,
  top: number,
  pet: PetState,
  nearMouth: (x: number, y: number) => boolean,
  cancelPress: () => void,
) {
  const table = scene.add
    .image(x, top, "table")
    .setOrigin(0.5, 0)
    .setDepth(2)
    .setVisible(false);
  table.setScale(TABLE_WIDTH / table.width);
  const y = top + 25;
  let current: { food: Food; view: Phaser.GameObjects.Image } | undefined;
  let drag:
    { pointer: Phaser.Input.Pointer; dx: number; dy: number } | undefined;

  function select(food: Food) {
    if (current?.food === food) return;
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
    const view = scene.add.image(x, y, food.id).setDepth(3).setAlpha(0);
    view
      .setScale(FOOD_SIZE / Math.max(view.width, view.height))
      .setInteractive({ useHandCursor: true });
    current = { food, view };
    scene.tweens.add({ targets: view, alpha: 1, duration: 180 });
    view.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
      if (drag || !pointer.leftButtonDown()) return;
      scene.tweens.killTweensOf(view);
      view.setAlpha(1);
      drag = {
        pointer,
        dx: view.x - pointer.worldX,
        dy: view.y - pointer.worldY,
      };
    });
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
    if (!drag) return;
    current?.view.setPosition(
      pointer.worldX + drag.dx,
      pointer.worldY + drag.dy,
    );
  }
  function cancel() {
    if (!drag || !current) return;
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
    if (pointer.wasCanceled || !nearMouth(view.x, view.y)) {
      cancel();
      return;
    }
    if (!pet.addSatiety(food.satiety)) {
      cancel();
      return;
    }
    drag = undefined;
    current = undefined;
    view.destroy();
  }
  function preventTap() {
    // Событие сцены приходит после pointerdown на еде или котике вторым пальцем.
    if (drag) cancelPress();
  }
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
  return { select, cancel };
}
