import Phaser from "phaser";
import { catalogLayout, TILE_STEP, VIEW_WIDTH } from "./toyCatalog";

const TAP_SLOP = 10;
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
) {
  let offset = 0;
  let press:
    | {
        pointer: Phaser.Input.Pointer;
        x: number;
        y: number;
        start: number;
        swiped: boolean;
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
    press = { pointer, ...local(pointer), start: offset, swiped: false };
  });
  function move(pointer: Phaser.Input.Pointer) {
    if (press?.pointer !== pointer) return;
    const { x, y } = local(pointer);
    if (Math.hypot(x - press.x, y - press.y) > TAP_SLOP) press.swiped = true;
    if (press.swiped && inRow(press.x, press.y)) {
      const next = layout.clamp(press.start + press.x - x);
      if (next !== offset) {
        offset = next;
        scroll(offset);
      }
    }
  }
  overlay.on("pointermove", move);
  overlay.on("pointerup", (pointer: Phaser.Input.Pointer) => {
    if (press?.pointer !== pointer) return;
    move(pointer);
    const { x, y, swiped } = press;
    press = undefined;
    if (swiped || pointer.wasCanceled) return;

    tap(x, y, inRow(x, y) ? layout.indexAt(x - viewLeft, offset) : undefined);
  });
  function cancel(pointer?: Phaser.Input.Pointer) {
    if (!pointer || pointer === press?.pointer) press = undefined;
  }
  const reset = () => cancel();
  scene.input.on("pointerupoutside", cancel);
  scene.game.events.on(Phaser.Core.Events.BLUR, reset);
  scene.game.events.on(Phaser.Core.Events.HIDDEN, reset);
  overlay.once("destroy", () => {
    scene.input.off("pointerupoutside", cancel);
    scene.game.events.off(Phaser.Core.Events.BLUR, reset);
    scene.game.events.off(Phaser.Core.Events.HIDDEN, reset);
  });
  return { reset, refresh: () => scroll(offset) };
}
