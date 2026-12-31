import Phaser from "phaser";
import {
  catalogLayout,
  catalogGesture,
  type CatalogGesture,
  TILE_STEP,
  VIEW_WIDTH,
} from "./toyCatalog";

// Предмет остаётся над исчезающей панелью и возвращающимися индикаторами.
export const CARRY_DEPTH = 7;

export function placeCatalogPart(
  part: Phaser.GameObjects.Image,
  x: number,
  leftEdge: number,
) {
  part.x = x;
  // Обрезаем каждый слой в координатах его текстуры, включая ключ мышки.
  const left = part.x - part.displayOriginX * part.scaleX;
  const start = Math.max(0, (leftEdge - left) / part.scaleX);
  const end = Math.min(
    part.width,
    (leftEdge + VIEW_WIDTH - left) / part.scaleX,
  );
  part.setVisible(end > start);
  if (end > start) part.setCrop(start, 0, end - start, part.height);
}

export function bindCatalogRow(
  scene: Phaser.Scene,
  overlay: Phaser.GameObjects.Rectangle,
  panel: Phaser.GameObjects.Container,
  viewLeft: number,
  rowY: number,
  layout: ReturnType<typeof catalogLayout>,
  ready: () => boolean,
  scroll: (offset: number) => void,
  tap: (x: number, y: number, index: number | undefined) => void,
  pull: (
    index: number,
    pointer: Phaser.Input.Pointer,
  ) => void | {
    move(pointer: Phaser.Input.Pointer): void;
    end(): void;
  },
) {
  let offset = 0;
  let closed = false;
  let press:
    | {
        pointer: Phaser.Input.Pointer;
        x: number;
        y: number;
        start: number;
        gesture: CatalogGesture;
        placement?: ReturnType<typeof pull>;
      }
    | undefined;

  function local(pointer: Phaser.Input.Pointer) {
    return {
      x: (pointer.worldX - panel.x) / panel.scaleX,
      y: (pointer.worldY - panel.y) / panel.scaleY,
    };
  }
  function inRow(x: number, y: number) {
    return (
      x >= viewLeft &&
      x < viewLeft + VIEW_WIDTH &&
      Math.abs(y - rowY) <= TILE_STEP / 2
    );
  }
  overlay.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
    if (!ready() || press || !pointer.leftButtonDown()) return;
    press = { pointer, ...local(pointer), start: offset, gesture: "tap" };
  });
  function update(pointer: Phaser.Input.Pointer) {
    if (press?.pointer !== pointer) return;
    if (press.gesture === "drag") {
      press.placement?.move(pointer);
      return;
    }
    const { x, y } = local(pointer);
    press.gesture = catalogGesture(
      press.gesture,
      x - press.x,
      y - press.y,
      y - rowY,
    );
    if (!inRow(press.x, press.y)) return;
    if (press.gesture === "drag") {
      const index = layout.indexAt(press.x - viewLeft, press.start);
      if (index !== undefined && pointer.leftButtonDown()) {
        press.placement = pull(index, pointer);
      }
    } else if (press.gesture === "scroll") {
      const next = layout.clamp(press.start + press.x - x);
      if (next !== offset) {
        offset = next;
        scroll(offset);
      }
    }
  }
  function move(pointer: Phaser.Input.Pointer) {
    if (!pointer.leftButtonDown()) cancel(pointer);
    else update(pointer);
  }
  function release(pointer: Phaser.Input.Pointer) {
    if (press?.pointer !== pointer) return;
    if (pointer.wasCanceled) return cancel(pointer);
    update(pointer);
    const { x, y, gesture } = press;
    cancel(pointer);
    if (gesture !== "tap") return;

    tap(x, y, inRow(x, y) ? layout.indexAt(x - viewLeft, offset) : undefined);
  }
  function cancel(pointer?: Phaser.Input.Pointer) {
    if (!press || (pointer && pointer !== press.pointer)) return;
    press.placement?.end();
    press = undefined;
    if (closed) overlay.setVisible(false);
  }
  const reset = () => cancel();
  const camera = scene.cameras.main;
  camera.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_START, reset);
  scene.input.on("pointermove", move);
  scene.input.on("pointerup", release);
  scene.input.on("pointerupoutside", cancel);
  scene.game.events.on(Phaser.Core.Events.BLUR, reset);
  scene.game.events.on(Phaser.Core.Events.HIDDEN, reset);
  overlay.once("destroy", () => {
    camera.off(Phaser.Cameras.Scene2D.Events.FADE_OUT_START, reset);
    scene.input.off("pointermove", move);
    scene.input.off("pointerup", release);
    scene.input.off("pointerupoutside", cancel);
    scene.game.events.off(Phaser.Core.Events.BLUR, reset);
    scene.game.events.off(Phaser.Core.Events.HIDDEN, reset);
  });
  return {
    reset,
    refresh() {
      closed = false;
      scroll(offset);
    },
    close() {
      // Прозрачный слой защищает комнату от второго касания до конца переноса.
      closed = true;
      if (!press) overlay.setVisible(false);
    },
  };
}
