import Phaser from "phaser";

const TAP_MAX_MS = 350;
const PET_DISTANCE = 20;
const PET_EXIT_GRACE_MS = 150;
const PET_IDLE_MS = 500;

export function bindPetGestures(
  scene: Phaser.Scene,
  parts: Phaser.GameObjects.Image[],
  onTap: () => void,
) {
  let lastStroke = 0;
  let leftPetAt = 0;
  let press:
    | {
        pointer: Phaser.Input.Pointer;
        x: number;
        y: number;
        distance: number;
        inside: boolean;
        canTap: boolean;
      }
    | undefined;

  function beginPress(pointer: Phaser.Input.Pointer) {
    if (press || !pointer.leftButtonDown()) return;
    press = {
      pointer,
      x: pointer.worldX,
      y: pointer.worldY,
      distance: 0,
      inside: true,
      canTap: true,
    };
  }

  function overPet(objects: Phaser.GameObjects.GameObject[]) {
    return parts.some((part) => objects.includes(part));
  }

  function stroke(
    pointer: Phaser.Input.Pointer,
    objects: Phaser.GameObjects.GameObject[],
  ) {
    if (!press || pointer !== press.pointer) return;
    if (!pointer.leftButtonDown()) {
      cancelPress();
      return;
    }
    const inside = overPet(objects);
    // Не засчитываем путь за пределами силуэта при возвращении пальца.
    const step =
      inside && press.inside
        ? Math.hypot(pointer.worldX - press.x, pointer.worldY - press.y)
        : 0;
    press.x = pointer.worldX;
    press.y = pointer.worldY;
    if (!inside && press.inside) {
      leftPetAt = scene.time.now;
    }
    press.inside = inside;
    if (!inside) press.canTap = false;
    if (step === 0) return;
    press.distance += step;
    if (press.distance >= PET_DISTANCE) {
      press.canTap = false;
      lastStroke = scene.time.now;
    }
  }

  function cancelPress() {
    press = undefined;
  }

  function release(
    pointer: Phaser.Input.Pointer,
    objects: Phaser.GameObjects.GameObject[],
  ) {
    if (!press || pointer !== press.pointer) return;
    const tap =
      press.canTap &&
      !pointer.wasCanceled &&
      overPet(objects) &&
      pointer.getDuration() <= TAP_MAX_MS &&
      press.distance +
        Math.hypot(pointer.worldX - press.x, pointer.worldY - press.y) <
        PET_DISTANCE;
    cancelPress();
    if (tap) onTap();
  }

  function releaseOutside(pointer: Phaser.Input.Pointer) {
    if (pointer === press?.pointer) cancelPress();
  }

  for (const part of parts) part.on("pointerdown", beginPress);
  scene.input.on("pointermove", stroke);
  scene.input.on("pointerup", release);
  scene.input.on("pointerupoutside", releaseOutside);
  scene.game.events.on(Phaser.Core.Events.BLUR, cancelPress);
  scene.game.events.on(Phaser.Core.Events.HIDDEN, cancelPress);
  return {
    cancelPress,
    get pressed() {
      return !!press;
    },
    get petting() {
      return (
        press !== undefined && press.inside && press.distance >= PET_DISTANCE
      );
    },
    get pettingVisual() {
      return (
        press !== undefined &&
        press.distance >= PET_DISTANCE &&
        (press.inside || scene.time.now - leftPetAt < PET_EXIT_GRACE_MS)
      );
    },
    update(time: number) {
      if (
        press &&
        press.distance >= PET_DISTANCE &&
        time - lastStroke >= PET_IDLE_MS
      ) {
        press.distance = 0;
      }
    },
    destroy() {
      for (const part of parts) part.off("pointerdown", beginPress);
      cancelPress();
      scene.input.off("pointermove", stroke);
      scene.input.off("pointerup", release);
      scene.input.off("pointerupoutside", releaseOutside);
      scene.game.events.off(Phaser.Core.Events.BLUR, cancelPress);
      scene.game.events.off(Phaser.Core.Events.HIDDEN, cancelPress);
    },
  };
}
